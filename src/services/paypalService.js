const axios = require('axios');
const config = require('../config/env');

function getBaseUrl() {
  return config.paypal.mode === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
}

async function getAccessToken() {
  if (!config.paypal.clientId || !config.paypal.clientSecret) {
    throw new Error('PayPal REST credentials (PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET) are not configured');
  }

  const credentials = Buffer.from(`${config.paypal.clientId}:${config.paypal.clientSecret}`).toString('base64');
  const response = await axios.post(
    `${getBaseUrl()}/v1/oauth2/token`,
    'grant_type=client_credentials',
    {
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      timeout: 10000,
    }
  );
  return response.data.access_token;
}

/**
 * Creates a PayPal Checkout order and returns the approval URL (`paypal_link`).
 */
async function createCheckoutOrder({ amount = '1.00', description = 'Monthly Fees For Job Hunt', invoiceId, returnUrl, cancelUrl }) {
  const accessToken = await getAccessToken();

  const response = await axios.post(
    `${getBaseUrl()}/v2/checkout/orders`,
    {
      intent: 'CAPTURE',
      purchase_units: [
        {
          invoice_id: invoiceId ? String(invoiceId) : undefined,
          description,
          amount: {
            currency_code: config.paypal.currency || 'USD',
            value: Number(amount).toFixed(2),
          },
        },
      ],
      application_context: {
        return_url: returnUrl,
        cancel_url: cancelUrl,
      },
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    }
  );

  const links = response.data.links || [];
  const approveLink = links.find((l) => l.rel === 'approve');
  return {
    id: response.data.id,
    paypal_link: approveLink ? approveLink.href : null,
    raw: response.data,
  };
}

module.exports = { createCheckoutOrder };
