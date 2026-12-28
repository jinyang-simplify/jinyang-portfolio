// The pictures are bundled with the site. Only editable item data goes into journal storage.
const Trip = (() => {
  Object.assign(Art.assets, TripLayouts.assets);
  Object.assign(Art.names, TripLayouts.names);

  function install(doc) {
    if (doc.juneTrip) return false;
    doc.juneTrip = true;
    // Keep the first spread, reuse empty slots 2–4, and retain handwritten pages in order.
    const old = doc.pages.splice(1, 3);
    const pages = TripLayouts.pages.map((layout, index) => ({
      ...layout,
      id: old[index]?.items.length === 0 ? old[index].id : Art.uid(),
      items: layout.items.map((item) => ({ ...item, id: Art.uid() })),
    }));
    doc.pages.splice(1, 0, ...pages, ...old.filter((p) => p.items.length));
    doc.index = 1;
    doc.closed = doc.atBack = false;
    return true;
  }
  return { install };
})();
