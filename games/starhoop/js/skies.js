/* Five example skies, made in the Creator itself: node tools/browser/creator.mjs --examples */
(function (root) {
  const SKIES = [
    'SH1.ARExDxAhCygaCRkSAAweIaVIAAAMTGFudGVybiBSb2FkMIo',
    'SH1.AQsxCQ4iDSQQDhgQUg4RAwYhKgm4AAAJU2lkZSBEb29yJH0',
    'SH1.AQ0xBB8jDSQQCh0XAREZAQYTAxYVKNE4TUQJU29mdCBQdXNoWmk',
    'SH1.ARIxCwkiFSURFhgQBQwPFxQACiItZRgzlQlUd28gUmluZ3Pm3w',
    'SH1.AQ8xGh8zDyQbCxoWFR0YBBYbAAoicgkWKpJwM5UKU2xvdyBXYXRlcogS'
  ];
  if (typeof module === 'object' && module.exports) module.exports = SKIES;
  else { root.SH = root.SH || {}; root.SH.SKIES = SKIES; }
})(typeof self !== 'undefined' ? self : this);
