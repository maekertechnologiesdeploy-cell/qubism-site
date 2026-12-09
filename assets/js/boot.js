/*
 * Runs before the page paints (a plain, blocking script in <head>): marks
 * that JavaScript is available, so the stylesheets may hide elements that
 * scripts will later reveal. Without JavaScript, nothing is hidden.
 * Kept in its own file because the Content-Security-Policy forbids inline
 * scripts.
 */
document.documentElement.classList.add('js');
