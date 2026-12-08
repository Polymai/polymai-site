// Existing links to the developer reference open the relevant answer.
function openLinkedDeveloperAnswer() {
  const answer = document.getElementById(location.hash.slice(1));
  if (answer instanceof HTMLDetailsElement) answer.open = true;
}
window.addEventListener("hashchange", openLinkedDeveloperAnswer);
openLinkedDeveloperAnswer();
