/* Public settings only. Price, promotion, Pixel ID, delivery fees and every secret live in the
   Google Sheet settings (menu "Bee Language") and reach this page through the endpoint below.
   endpoint: the Apps Script web app address, https://script.google.com/macros/s/…/exec (not a secret).
   While it is empty the page shows everything but does not accept orders. */
window.BEE_ORDER = {
  endpoint: '',
  price: 2100 /* shown until the sheet answers; the sheet's price always wins */
};
