/* Schedule as a real .xlsx file (an uncompressed zip of XML), with no library. */
var PortalExport = (function () {
  function esc(s) {
    return String(s)
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* Cell: text, number, or {date: 'YYYY-MM-DD'}. Excel counts days from 1899-12-30. */
  function cell(v, header) {
    if (v && v.date) return '<c s="2"><v>' + (Portal.toDay(v.date) + 25569) + '</v></c>';
    if (typeof v === 'number') return '<c><v>' + v + '</v></c>';
    return '<c t="inlineStr"' + (header ? ' s="1"' : '') + '><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
  }

  var XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  var MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  var REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  var PKG = 'http://schemas.openxmlformats.org/package/2006/';
  var TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';

  function sheetXml(sheet) {
    return XML + '<worksheet xmlns="' + MAIN + '"><sheetViews><sheetView workbookViewId="0">' +
      '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
      sheet.widths.map(function (w, i) {
        return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>';
      }).join('') + '</cols><sheetData>' +
      sheet.rows.map(function (row, i) {
        return '<row>' + row.map(function (v) { return cell(v, i === 0); }).join('') + '</row>';
      }).join('') + '</sheetData></worksheet>';
  }

  function crc32(bytes) {
    var c = -1;
    for (var i = 0; i < bytes.length; i++) {
      c ^= bytes[i];
      for (var k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    return (c ^ -1) >>> 0;
  }

  function zip(files) {
    var enc = new TextEncoder(), body = [], central = [], offset = 0, centralSize = 0;
    function record(size, fields) {
      var view = new DataView(new ArrayBuffer(size));
      fields.forEach(function (f) { f[1] === 4 ? view.setUint32(f[0], f[2], true) : view.setUint16(f[0], f[2], true); });
      return new Uint8Array(view.buffer);
    }
    Object.keys(files).forEach(function (path) {
      var name = enc.encode(path), data = enc.encode(files[path]), crc = crc32(data);
      var local = record(30, [[0, 4, 0x04034b50], [4, 2, 20], [12, 2, 33], [14, 4, crc],
        [18, 4, data.length], [22, 4, data.length], [26, 2, name.length]]);
      var entry = record(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [14, 2, 33], [16, 4, crc],
        [20, 4, data.length], [24, 4, data.length], [28, 2, name.length], [42, 4, offset]]);
      body.push(local, name, data);
      central.push(entry, name);
      offset += local.length + name.length + data.length;
      centralSize += entry.length + name.length;
    });
    var n = Object.keys(files).length;
    var end = record(22, [[0, 4, 0x06054b50], [8, 2, n], [10, 2, n], [12, 4, centralSize], [16, 4, offset]]);
    return new Blob(body.concat(central, [end]), { type: TYPE + 'sheet' });
  }

  function build(project) {
    var tasks = [['Project', 'Character', 'Task', 'Start', 'End', 'Days', 'Status', 'Version', 'Date note']];
    project.assets.forEach(function (a) {
      a.tasks.forEach(function (t) {
        tasks.push([project.name, a.name, t.name, { date: t.start }, { date: t.end },
          Portal.toDay(t.end) - Portal.toDay(t.start) + 1, t.received ? 'Received' : Portal.STATUS[t.status], t.version || '',
          t.placeholder ? 'Placeholder, not confirmed' : '']);
      });
    });
    var milestones = [['Milestone', 'Date', 'Date note']].concat(project.milestones.map(function (m) {
      return [m.name, { date: m.date }, m.placeholder ? 'Placeholder, not confirmed' : ''];
    }));
    var received = [['Character', 'Received from client', 'Date']];
    project.assets.forEach(function (a) {
      a.received.forEach(function (r) { received.push([a.name, r.name, { date: r.date }]); });
    });
    var sheets = [
      { name: 'Schedule', widths: [20, 16, 26, 13, 13, 7, 14, 12, 28], rows: tasks },
      { name: 'Milestones', widths: [36, 13, 28], rows: milestones },
      { name: 'From client', widths: [16, 36, 13], rows: received }
    ];

    var files = {
      '[Content_Types].xml': XML + '<Types xmlns="' + PKG + 'content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="' + TYPE + 'sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="' + TYPE + 'styles+xml"/>' +
        sheets.map(function (s, i) {
          return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + TYPE + 'worksheet+xml"/>';
        }).join('') + '</Types>',
      '_rels/.rels': XML + '<Relationships xmlns="' + PKG + 'relationships"><Relationship Id="rId1" Type="' + REL +
        '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': XML + '<workbook xmlns="' + MAIN + '" xmlns:r="' + REL + '"><sheets>' +
        sheets.map(function (s, i) {
          return '<sheet name="' + s.name + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
        }).join('') + '</sheets></workbook>',
      'xl/_rels/workbook.xml.rels': XML + '<Relationships xmlns="' + PKG + 'relationships">' +
        sheets.map(function (s, i) {
          return '<Relationship Id="rId' + (i + 1) + '" Type="' + REL + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>';
        }).join('') + '<Relationship Id="rId9" Type="' + REL + '/styles" Target="styles.xml"/></Relationships>',
      'xl/styles.xml': XML + '<styleSheet xmlns="' + MAIN + '">' +
        '<numFmts count="1"><numFmt numFmtId="164" formatCode="d\\ mmm\\ yyyy"/></numFmts>' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
        '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
        '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
    };
    sheets.forEach(function (s, i) { files['xl/worksheets/sheet' + (i + 1) + '.xml'] = sheetXml(s); });
    return zip(files);
  }

  function download(project) {
    var url = URL.createObjectURL(build(project));
    var a = document.createElement('a');
    a.href = url;
    a.download = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '_schedule_' + Portal.today() + '.xlsx';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }

  return { build: build, download: download };
})();
