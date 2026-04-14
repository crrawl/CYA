const SHOP_IMAGE_MAP = {
  "wifi-pineapple-nano": "/uploads/shop-wifi-pineapple.svg",
  "proxmark-rfid-kit": "/uploads/shop-proxmark.svg",
  "usb-payload-pack": "/uploads/shop-usb-payload.svg",
  "mini-lan-tap": "/uploads/shop-lan-tap.svg",
  "physical-entry-essentials": "/uploads/shop-entry-kit.svg",
  "operator-cable-case": "/uploads/shop-cable-case.svg",
  "rogue-ap-bundle": "/uploads/shop-rogue-ap.svg",
  "dropbox-implant-case": "/uploads/shop-dropbox.svg"
};

function getShopImagePath(product) {
  return SHOP_IMAGE_MAP[product?.slug] || "/uploads/default-avatar.svg";
}

function getShopImageAlt(product) {
  return `${product?.title || "Product"} visual`;
}

function ensureShopToast() {
  let toast = document.getElementById("shop-toast");
  if (toast) {
    return toast;
  }

  toast = document.createElement("div");
  toast.id = "shop-toast";
  toast.className = "shop-toast";
  toast.hidden = true;
  document.body.appendChild(toast);
  return toast;
}

let shopToastTimer = null;

function showShopToast(message) {
  const toast = ensureShopToast();
  toast.textContent = message;
  toast.hidden = false;
  toast.classList.add("is-visible");

  clearTimeout(shopToastTimer);
  shopToastTimer = setTimeout(() => {
    toast.classList.remove("is-visible");
    toast.hidden = true;
  }, 2400);
}

window.CYA_SHOP_UI = {
  getShopImagePath,
  getShopImageAlt,
  showShopToast
};
