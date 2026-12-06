/* Zone monétaire détectée sur l'appareil (fuseau horaire, puis région du navigateur) — aucun choix demandé au visiteur. */
(function () {
  var ISO = {}; 'CM GA CG CF TD GQ'.split(' ').forEach(function (c) { ISO[c] = 'XAF'; }); 'BJ BF CI GW ML NE SN TG'.split(' ').forEach(function (c) { ISO[c] = 'XOF'; });
  'FR DE ES IT PT BE NL LU AT IE FI GR SK SI EE LV LT MT CY HR MC AD SM VA ME XK RE GP MQ GF YT PM BL MF'.split(' ').forEach(function (c) { ISO[c] = 'EUR'; });
  var TZ = { Douala: 'CM', Libreville: 'GA', Brazzaville: 'CG', Bangui: 'CF', Ndjamena: 'TD', Malabo: 'GQ', 'Porto-Novo': 'BJ', Ouagadougou: 'BF', Abidjan: 'CI', Bissau: 'GW', Bamako: 'ML', Niamey: 'NE', Dakar: 'SN', Lome: 'TG', Reunion: 'RE', Mayotte: 'YT', Martinique: 'MQ', Guadeloupe: 'GP', Cayenne: 'GF', Miquelon: 'PM' };
  var EU = /^Europe\/(Paris|Berlin|Madrid|Rome|Brussels|Amsterdam|Lisbon|Vienna|Dublin|Helsinki|Athens|Luxembourg|Bratislava|Ljubljana|Tallinn|Riga|Vilnius|Malta|Monaco|Andorra|Zagreb|Nicosia|San_Marino|Vatican|Podgorica|Busingen)$|^Atlantic\/(Madeira|Canary|Azores)$|^Africa\/Ceuta$/;
  function detect() {
    try { var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '', city = tz.split('/').pop();
      if (TZ[city]) return ISO[TZ[city]]; if (EU.test(tz)) return 'EUR';
      var ls = navigator.languages || [navigator.language || ''];
      for (var i = 0; i < ls.length; i++) { var r = (ls[i].split('-')[1] || '').toUpperCase(); if (ISO[r] && !/^(Africa|Europe)\//.test(tz)) return ISO[r]; }
    } catch (e) { /* navigateur ancien */ }
    return 'USD';
  }
  var m = document.cookie.match(/(?:^|; )dv_zone=([A-Z]{3})/), z = detect();
  if (!m || m[1] !== z) {
    document.cookie = 'dv_zone=' + z + '; path=/; max-age=31536000; samesite=lax';
    if (document.documentElement.dataset.zone !== z && !document.documentElement.dataset.locked && !sessionStorage.getItem('dv_zr')) { sessionStorage.setItem('dv_zr', '1'); location.reload(); }
  }
})();
