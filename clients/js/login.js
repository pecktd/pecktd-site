/* The login box, shared by the client page and the admin page. */
import { onUser, logIn, logOut, resetPassword, watchProjects } from './cloud.js';

const $ = (id) => document.getElementById(id);
const say = (text) => { $('login-message').textContent = text; };

const PROBLEMS = {
  'auth/invalid-credential': 'That email and password do not match. Please try again.',
  'auth/wrong-password': 'That email and password do not match. Please try again.',
  'auth/user-not-found': 'That email and password do not match. Please try again.',
  'auth/invalid-email': 'Please type your full email address.',
  'auth/user-disabled': 'This login has been turned off. Please contact Peck.',
  'auth/too-many-requests': 'Too many tries. Please wait a few minutes, or reset your password.',
  'auth/network-request-failed': 'Could not connect. Please check your internet connection.'
};
const problem = (e) => PROBLEMS[e.code] || 'Something went wrong (' + (e.code || e.message) + '). Please try again.';

/* Runs a button's work once at a time. */
async function busy(work) {
  $('log-in').disabled = $('forgot').disabled = true;
  try { await work(); } catch (e) { say(problem(e)); }
  $('log-in').disabled = $('forgot').disabled = false;
}

$('login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const email = $('email').value.trim(), password = $('password').value;
  if (!email || !password) return say('Please type your email and password.');
  say('Logging in…');
  busy(async () => {
    try { await logIn(email, password); } finally { $('password').value = ''; }
  });
});

$('forgot').addEventListener('click', () => {
  const email = $('email').value.trim();
  if (!email) return say('Type your email above first, then click this again.');
  say('Sending…');
  busy(async () => {
    await resetPassword(email);
    say('If this email has a login, a link to set the password is on its way. Please check the spam folder too.');
  });
});

$('log-out').addEventListener('click', async () => { await logOut(); location.reload(); });

/* open({admin, projects}) runs after login and again whenever the data changes. */
export function start(open) {
  let current = null;
  onUser((user) => {
    /* Logged out, or changed login, maybe in another tab: start clean so no old data stays. */
    if (current && (!user || user.uid !== current)) return location.reload();
    if (!user) {
      $('login-form').hidden = false;
      say('');
      return $('email').focus();
    }
    if (current) return;
    current = user.uid;
    $('login-form').hidden = true;
    say('Loading…');
    const slow = setTimeout(() => say('Still loading. Please check your internet connection.'), 10000);
    watchProjects(user.uid, (data) => {
      clearTimeout(slow);
      $('login').hidden = true;
      document.querySelector('.nav').hidden = false;
      open(data);
    }, (e) => {
      clearTimeout(slow);
      $('login').hidden = false;
      say('The project could not be loaded (' + e.code + '). Please reload the page.');
    });
  });
}
