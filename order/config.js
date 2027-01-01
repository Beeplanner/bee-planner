/* Public settings only. Price, promotion, Pixel ID, delivery fees and every secret live in the
   Google Sheet settings (menu "Bee Language") and reach this page through the endpoint below.
   endpoint: the Apps Script web app address, https://script.google.com/macros/s/…/exec (not a secret).
   While it is empty the page shows everything but does not accept orders. */
window.BEE_ORDER = {
  endpoint: 'https://script.google.com/macros/s/AKfycbwf_qQk8x8hFnLkPkSUQhxivDSDDKmAD-WMW3z_oM0-PsQf3zWHO6DNvUkm1w7r_cVB/exec',
  price: 2100 /* shown until the sheet answers; the sheet's price always wins */
};
