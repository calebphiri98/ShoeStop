export const formatOrderDate = value => {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Blantyre', day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23' }).format(date) + ' CAT';
};
export const formatCurrency = value => new Intl.NumberFormat('en-MW', { style:'currency',currency:'MWK',minimumFractionDigits:0, maximumFractionDigits:2 }).format(value).replace('MWK','MK');
