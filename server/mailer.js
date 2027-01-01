'use strict';

const nodemailer = require('nodemailer');

let transporter = null;

if (process.env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false') === 'true',
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
}

const FROM = process.env.SMTP_FROM || 'Travex Global Forwarding <no-reply@travex.app>';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function layout(title, body) {
  return `<!doctype html>
<html lang="fr"><body style="margin:0;padding:0;background:#F7F7F7;font-family:Arial,Helvetica,sans-serif;color:#191919">
  <div style="max-width:560px;margin:0 auto;padding:24px 16px">
    <div style="background:#172B4D;border-radius:16px 16px 0 0;padding:20px 24px">
      <div style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:.04em">TRAVEX</div>
      <div style="color:#C7D0DC;font-size:13px">Global Forwarding · Expédition</div>
    </div>
    <div style="background:#ffffff;padding:28px 24px;border-radius:0 0 16px 16px;box-shadow:0 8px 24px rgba(23,43,77,.10)">
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.4">${escapeHtml(title)}</h1>
      ${body}
      <p style="margin:24px 0 0;font-size:12px;color:#717277">Cet e-mail a été envoyé par Travex Global Forwarding. Si vous n’êtes pas à l’origine de cette demande, vous pouvez l’ignorer.</p>
    </div>
  </div>
</body></html>`;
}

async function sendMail(to, subject, html) {
  if (!to || !transporter) return false;
  try {
    await transporter.sendMail({ from: FROM, to, subject, html });
    return true;
  } catch (err) {
    console.error('Envoi e-mail échoué :', err.message);
    return false;
  }
}

async function sendQuoteConfirmation(quote) {
  if (!quote.contact.email) return false;
  const typeLabel = { roro: 'Expédition', container: 'Conteneur', service: 'Autre service' }[quote.type] || quote.type;
  return sendMail(
    quote.contact.email,
    `Votre demande de cotation ${quote.number} est enregistrée`,
    layout(
      `Bonjour ${quote.contact.name},`,
      `<p style="margin:0 0 12px;font-size:15px;line-height:1.6">Nous avons bien reçu votre demande de cotation <strong>${escapeHtml(quote.number)}</strong> (${escapeHtml(typeLabel)}).</p>
       <p style="margin:0 0 12px;font-size:15px;line-height:1.6">Notre équipe l’étudie et vous répondra par e-mail ou WhatsApp dès que possible.</p>
       <div style="background:#F7F7F7;border-left:4px solid #365477;border-radius:8px;padding:14px 16px;margin:18px 0;font-size:14px;line-height:1.6">
         <strong>Récapitulatif</strong><br>
         Demande : ${escapeHtml(quote.number)}<br>
         Type : ${escapeHtml(typeLabel)}<br>
         Adresse de l’expéditeur : ${escapeHtml(quote.contact.address || '—')}<br>
         Destinataire : ${escapeHtml(quote.contact.recipientName || '—')}<br>
         Contact destinataire : ${escapeHtml(quote.contact.recipientPhone || '—')}${quote.contact.recipientEmail ? ` / ${escapeHtml(quote.contact.recipientEmail)}` : ''}<br>
         Adresse destinataire : ${escapeHtml(quote.contact.recipientAddress || '—')}<br>
         Statut : Reçue
       </div>`
    )
  );
}

async function sendQuoteResponse(quote) {
  if (!quote.contact.email || !quote.adminResponse) return false;
  const decision = quote.status === 'accepted' ? 'acceptée' : quote.status === 'refused' ? 'refusée' : '';
  return sendMail(
    quote.contact.email,
    `Réponse à votre demande de cotation ${quote.number}`,
    layout(
      `Bonjour ${quote.contact.name},`,
      `<p style="margin:0 0 12px;font-size:15px;line-height:1.6">Votre demande <strong>${escapeHtml(quote.number)}</strong> a été traitée par notre équipe.</p>
       <div style="background:#F7F7F7;border-left:4px solid #365477;border-radius:8px;padding:14px 16px;margin:18px 0;font-size:14px;line-height:1.6">
         ${decision ? `<strong>Décision :</strong> Demande ${escapeHtml(decision)}<br><br>` : ''}
         <strong>Prix proposé :</strong> ${escapeHtml(quote.adminResponse.price || 'Sur cotation')}<br><br>
         ${escapeHtml(quote.adminResponse.message || '').replace(/\n/g, '<br>')}
       </div>
       <p style="margin:0;font-size:14px;color:#717277">Connectez-vous à votre espace client pour suivre l’avancement de votre demande.</p>`
    )
  );
}

async function sendPasswordReset(user, resetUrl) {
  if (!user.email) return false;
  if (!transporter) {
    console.log(`🔗 Lien de réinitialisation (démo, SMTP non configuré) : ${resetUrl}`);
  }
  return sendMail(
    user.email,
    'Réinitialisation de votre mot de passe',
    layout(
      `Bonjour ${user.name},`,
      `<p style="margin:0 0 12px;font-size:15px;line-height:1.6">Vous avez demandé la réinitialisation de votre mot de passe.</p>
       <p style="margin:24px 0;text-align:center"><a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#0096b3;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:10px;font-weight:600">Choisir un nouveau mot de passe</a></p>
       <p style="margin:0;font-size:13px;color:#717277">Ce lien expire dans 1 heure. Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.</p>`
    )
  );
}

function canSendQuoteAlerts() {
  return Boolean(transporter && process.env.ADMIN_EMAIL);
}

async function sendNewQuoteAlert(quote) {
  if (!process.env.ADMIN_EMAIL) return false;
  const typeLabel = { roro: 'Expédition', container: 'Conteneur', service: 'Autre service' }[quote.type] || quote.type;
  return sendMail(
    process.env.ADMIN_EMAIL,
    `Nouvelle demande de cotation ${quote.number}`,
    layout(
      `Nouvelle demande ${quote.number}`,
      `<p style="margin:0 0 12px;font-size:15px;line-height:1.6"><strong>${escapeHtml(
        quote.contact.name
      )}</strong> a envoyé une demande ${escapeHtml(typeLabel)}.</p>
       <div style="background:#F7F7F7;border-left:4px solid #365477;border-radius:8px;padding:14px 16px;margin:18px 0;font-size:14px;line-height:1.6">
         Téléphone : ${escapeHtml(quote.contact.phone || '—')}<br>
         E-mail : ${escapeHtml(quote.contact.email || '—')}<br>
         Adresse de l’expéditeur : ${escapeHtml(quote.contact.address || '—')}<br>
         Destinataire : ${escapeHtml(quote.contact.recipientName || '—')}<br>
         Téléphone destinataire : ${escapeHtml(quote.contact.recipientPhone || '—')}<br>
         E-mail destinataire : ${escapeHtml(quote.contact.recipientEmail || '—')}<br>
         Adresse destinataire : ${escapeHtml(quote.contact.recipientAddress || '—')}<br>
         Demande : ${escapeHtml(quote.number)}
       </div>
       <p style="font-size:14px"><strong>Détails de la cotation</strong></p>
       <pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px">${escapeHtml(JSON.stringify({
         ...quote.payload,
         photo: quote.payload && quote.payload.photo ? 'Photo disponible dans le tableau de bord' : undefined,
         distance: quote.distance || undefined,
       }, null, 2))}</pre>
       <p style="margin:0;font-size:13px;color:#717277">Connectez-vous à l’espace administrateur pour traiter cette demande.</p>`
    )
  );
}

async function sendNewContactAlert(message) {
  if (!process.env.ADMIN_EMAIL) return false;
  return sendMail(
    process.env.ADMIN_EMAIL,
    `Nouveau message de contact — ${message.subject}`,
    layout(
      'Nouveau message de contact',
      `<p style="margin:0 0 12px;font-size:15px;line-height:1.6"><strong>${escapeHtml(
        message.name
      )}</strong> a envoyé un message via la page Contact (${escapeHtml(message.subject)}).</p>
       <div style="background:#F7F7F7;border-left:4px solid #365477;border-radius:8px;padding:14px 16px;margin:18px 0;font-size:14px;line-height:1.6">
         Téléphone : ${escapeHtml(message.phone || '—')}<br>
         E-mail : ${escapeHtml(message.email || '—')}<br>
         Message : ${escapeHtml(message.message)}
       </div>
       <p style="margin:0;font-size:13px;color:#717277">Répondez directement au client : ses coordonnées sont ci-dessus.</p>`
    )
  );
}

module.exports = { sendMail, sendQuoteConfirmation, sendQuoteResponse, sendPasswordReset, sendNewQuoteAlert, sendNewContactAlert, canSendQuoteAlerts };
