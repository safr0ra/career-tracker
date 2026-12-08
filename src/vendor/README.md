# Vendored front-end libraries

`chart.auto.js` is an ESM bundle of [Chart.js](https://www.chartjs.org/) `4.4.7` (`chart.js/auto`) produced by:

```bash
npm run vendor:chart
```

It is committed so GitHub Pages can serve Analytics charts without a CDN or `node_modules`. Rebuild after upgrading the `chart.js` dependency. ESLint ignores this folder.
