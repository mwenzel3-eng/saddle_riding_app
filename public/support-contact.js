const contactForm = document.querySelector('#support-contact');
const supportEmail = document.querySelector('#support-email');

contactForm.addEventListener('submit', event => {
  event.preventDefault();
  const subject = contactForm.elements.namedItem('subject');
  const message = contactForm.elements.namedItem('message');

  subject.value = subject.value.trim();
  message.value = message.value.trim();
  if (!contactForm.reportValidity()) return;

  const title = encodeURIComponent('Saddle Up support: ' + subject.value);
  const body = encodeURIComponent(message.value.replace(/\r?\n/g, '\r\n'));
  window.location.href = supportEmail.href + '?subject=' + title + '&body=' + body;
});
contactForm.hidden = false;
