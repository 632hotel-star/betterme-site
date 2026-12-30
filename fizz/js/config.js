/*
 * The one place to update the page.
 * appStoreUrl: empty while Fizz is not on the App Store, and the page says «قريبًا». Put the link here
 *   (https://apps.apple.com/app/id…) and every button becomes Apple's own badge.
 * supportEmail: the public contact address on the support and privacy pages. Must be set before publishing.
 * price: SAR, as in Fizz/Fizz.storekit.
 */
window.FZ = window.FZ || {};
FZ.config = {
  appStoreUrl: '',
  supportEmail: 'support@betterme.fitness',
  price: { monthly: 8, yearly: 49 },
  // Apple's official badge, served by Apple Marketing Tools.
  badge: {
    ar: 'https://toolbox.marketingtools.apple.com/api/badges/download-on-the-app-store/black/ar-sa?size=250x83',
    en: 'https://toolbox.marketingtools.apple.com/api/badges/download-on-the-app-store/black/en-us?size=250x83'
  }
};
