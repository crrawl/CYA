const form = document.getElementById("ticket-form");
const message = document.getElementById("ticket-message");
const ticketView = document.getElementById("ticket-view");
const ticketHeading = document.getElementById("ticket-heading");
const ticketCopy = document.getElementById("ticket-copy");
const ticketStatusBadge = document.getElementById("ticket-status-badge");
const ticketIdNode = document.getElementById("ticket-id");
const requesterNode = document.getElementById("ticket-requester");
const emailNode = document.getElementById("ticket-email");
const subjectNode = document.getElementById("ticket-subject");
const adminNode = document.getElementById("ticket-admin");
const ticketMessageBody = document.getElementById("ticket-message-body");

function getTicketId() {
  const parts = window.location.pathname.split("/").filter(Boolean);
  const maybeId = parts[1];
  return /^[1-9][0-9]*$/.test(maybeId || "") ? maybeId : null;
}

async function readJson(response) {
  try {
    return await response.json();
  } catch (_error) {
    return {};
  }
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const data = await readJson(response);
  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }

  return data;
}

function renderTicket(ticket) {
  ticketView.hidden = false;
  ticketHeading.textContent = `Ticket #${ticket.id}`;
  ticketCopy.textContent = "Use this link when communicating with support or reopening the issue.";
  ticketStatusBadge.textContent = ticket.status;
  ticketIdNode.textContent = `#${ticket.id}`;
  requesterNode.textContent = ticket.fullName;
  emailNode.textContent = ticket.email;
  subjectNode.textContent = ticket.subject;
  adminNode.textContent = ticket.assignedAdmin || "Unassigned";
  ticketMessageBody.textContent = ticket.message;
}

async function loadTicket() {
  const ticketId = getTicketId();
  if (!ticketId) {
    return;
  }

  form.hidden = true;

  try {
    const data = await request(`/api/tickets/${ticketId}`);
    renderTicket(data.ticket);
    message.textContent = `Loaded ticket #${ticketId}.`;
    message.classList.remove("is-error");
  } catch (error) {
    message.textContent = error.message;
    message.classList.add("is-error");
  }
}

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "Submitting ticket...";
  message.classList.remove("is-error");

  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());

  try {
    const data = await request("/api/tickets", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    window.location.href = `/ticket/${data.ticket.id}`;
  } catch (error) {
    message.textContent = error.message;
    message.classList.add("is-error");
  }
});

document.addEventListener("DOMContentLoaded", () => {
  loadTicket();
});
