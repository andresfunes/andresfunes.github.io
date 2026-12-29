// Preserve links shared before the simulators had their own pages.
(() => {
  const targets = new Map([
    ['#payments', 'payment-gateway/'],
    ['#zones', 'geospatial-search/'],
    ['#triangles', 'geospatial-search/#triangles'],
    ['#pow', 'proof-of-work/']
  ]);
  function redirect() {
    const target = targets.get(location.hash);
    if (target) location.replace('projects/' + target);
  }
  redirect();
  window.addEventListener('hashchange', redirect);
})();
