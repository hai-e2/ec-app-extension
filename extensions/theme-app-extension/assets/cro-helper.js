(function() {
  if (window.CRO_HUB) {
    console.warn("[cro-hub locale] window.CRO_HUB already exists, skipping reinit", window.CRO_HUB);
    return;
  }
  var hostMoney = function() {
    var candidates = [window.EComposer, window.EComRise];
    for (var index = 0; index < candidates.length; index++) {
      if (candidates[index] && typeof candidates[index].formatMoney === "function") return candidates[index];
    }
    return null;
  };
  var activeMoneyFormat = function() {
    var host = hostMoney() || window.EComposer || window.EComRise || {};
    return (host.currencyCodeEnabled ? host.money_with_currency_format : host.money_format) || "";
  };
  var formatMoney = function(amount) {
    var host = hostMoney();
    if (!host) return amount;
    try {
      return host.formatMoney(amount);
    } catch (err) {
      console.error("[cro-hub locale] host formatMoney failed", err);
      return amount;
    }
  };
  window.CRO_HUB = {
    currentLocale: window.Shopify && window.Shopify.locale || "en",
    formatMoney,
    /* Whether the parent app's embed has published its formatter yet — a
       widget that cannot price without it checks this instead of naming a
       host global. */
    get hasHostFormatter() {
      return hostMoney() !== null;
    },
    /* Shop currency → active presentment currency. Widgets need it because
       merchant-configured money (a bundle price, a "spend $50" threshold)
       is stored in the shop currency while everything they price a cart
       against is presentment. Read on every access: `window.Shopify.currency`
       is set by the theme and can land after this file has run. */
    get currencyRate() {
      var rate = Number(window.Shopify && window.Shopify.currency && window.Shopify.currency.rate);
      return isFinite(rate) && rate > 0 ? rate : 1;
    },
    /* Widgets that need to keep a Subtotal/Discount/Total row additive (e.g.
       "Subtotal − Discount == Total") round to this grain in cents *before*
       formatting each value, instead of letting `formatMoney` round each one
       independently — see `BaseWidget.roundMoneyCents`. Read on every access
       rather than computed once: the host embed is an async script, so its
       money format can land after this file has run. */
    get moneyDecimals() {
      return /no_decimals/.test(activeMoneyFormat()) ? 0 : 2;
    }
  };
})();
(function() {
  var requested = {};
  var loadWidgets = function() {
    document.querySelectorAll("[data-widget-src]").forEach(function(element) {
      var src = element.getAttribute("data-widget-src");
      if (!src || requested[src]) return;
      requested[src] = true;
      var script = document.createElement("script");
      script.type = "module";
      script.src = src;
      document.head.appendChild(script);
    });
  };
  loadWidgets();
  document.addEventListener("shopify:section:load", loadWidgets);
})();
