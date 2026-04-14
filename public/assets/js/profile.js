const avatar = document.getElementById("profile-avatar");
const fullName = document.getElementById("profile-name");
const role = document.getElementById("profile-role");
const email = document.getElementById("profile-email");
const phone = document.getElementById("profile-phone");
const username = document.getElementById("profile-username");
const country = document.getElementById("profile-country");
const city = document.getElementById("profile-city");
const form = document.getElementById("profile-form");
const message = document.getElementById("profile-message");
const logoutButton = document.getElementById("logout-profile");
const getLabPanel = document.getElementById("profile-get-lab");
const getCountryForm = document.getElementById("profile-country-get-form");
const getCountryMessage = document.getElementById("profile-country-get-message");
const countryOptions = document.getElementById("profile-country-options");
const cityOptions = document.getElementById("profile-city-options");
const getCountryOptions = document.getElementById("profile-country-get-options");
const getCityOptions = document.getElementById("profile-city-get-options");
const formCountryInput = form?.querySelector('input[name="country"]');
const formCityInput = form?.querySelector('input[name="city"]');
const getLabCountryInput = getCountryForm?.querySelector('input[name="country"]');
const getLabCityInput = getCountryForm?.querySelector('input[name="city"]');

let currentUser = null;
let loadedUser = null;
let trainingLabs = {
  getCountryUpdate: false,
  getLocationUpdate: false
};

function getProfileIdentifier() {
  const parts = window.location.pathname.split("/").filter(Boolean);
  return parts[1] || "me";
}

function getProfileApiUrl() {
  const identifier = getProfileIdentifier();
  return identifier === "me" ? "/api/users/me" : `/api/users/${encodeURIComponent(identifier)}`;
}

function isOwnProfile(user) {
  return getProfileIdentifier() === "me" || String(user.id) === String(currentUser?.id || "");
}

async function readJson(response) {
  try {
    return await response.json();
  } catch (_error) {
    return {};
  }
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...options
  });

  const data = await readJson(response);
  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }

  return data;
}

function updateMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("is-error", isError);
  message.removeAttribute("data-i18n");
}

function renderOptions(target, items) {
  if (!target) {
    return;
  }

  target.innerHTML = items.map((item) => `<option value="${item}"></option>`).join("");
}

async function loadMatches(field, query, selectedCountry = "") {
  const params = new URLSearchParams({
    field,
    q: query,
    trace: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
  });

  if (field === "city" && selectedCountry) {
    params.set("country", selectedCountry);
  }

  try {
    const payload = await request(`/api/users/me/location-search?${params.toString()}`, {
      method: "GET"
    });
    return payload.matches || [];
  } catch (_error) {
    return [];
  }
}

async function refreshCountrySuggestions(input, target) {
  const matches = await loadMatches("country", input.value.trim());
  renderOptions(target, matches);
}

async function refreshCitySuggestions(countryInput, cityInput, target) {
  const selectedCountry = countryInput.value.trim();
  if (!selectedCountry) {
    renderOptions(target, []);
    return;
  }

  const matches = await loadMatches("city", cityInput.value.trim(), selectedCountry);
  renderOptions(target, matches);
}

function bindAutocomplete(countryInput, cityInput, countryTarget, cityTarget) {
  if (!countryInput || !cityInput) {
    return;
  }

  const handleCountryTyping = () => {
    refreshCountrySuggestions(countryInput, countryTarget);
  };

  const handleCountryChange = () => {
    cityInput.value = "";
    renderOptions(cityTarget, []);
    refreshCitySuggestions(countryInput, cityInput, cityTarget);
  };

  const handleCityTyping = () => {
    refreshCitySuggestions(countryInput, cityInput, cityTarget);
  };

  countryInput.addEventListener("focus", handleCountryTyping);
  countryInput.addEventListener("input", handleCountryTyping);
  countryInput.addEventListener("keyup", handleCountryTyping);
  countryInput.addEventListener("change", handleCountryChange);

  cityInput.addEventListener("focus", handleCityTyping);
  cityInput.addEventListener("input", handleCityTyping);
  cityInput.addEventListener("keyup", handleCityTyping);
}

function fillProfile(user) {
  loadedUser = user;
  avatar.src = user.profileImagePath || "/uploads/default-avatar.svg";
  fullName.textContent = user.fullName || user.username;
  role.textContent = window.CYA_I18N.t("profile.roleLabel", { role: user.role });
  email.textContent = user.email || "-";
  phone.textContent = user.phone || "-";
  username.textContent = user.username || "-";
  country.textContent = user.country || "-";
  city.textContent = user.city || "-";

  form.elements.fullName.value = user.fullName || "";
  form.elements.email.value = user.email || "";
  form.elements.phone.value = user.phone || "";
  if (formCountryInput) {
    formCountryInput.value = user.country || "";
  }
  if (formCityInput) {
    formCityInput.value = user.city || "";
  }
  form.style.display = isOwnProfile(user) ? "grid" : "none";
  message.style.display = isOwnProfile(user) ? "block" : "none";

  if (getCountryForm) {
    if (getLabCountryInput) {
      getLabCountryInput.value = user.country || "";
    }
    if (getLabCityInput) {
      getLabCityInput.value = user.city || "";
    }
  }

  if (getLabPanel) {
    getLabPanel.hidden = !(isOwnProfile(user) && trainingLabs.getLocationUpdate);
  }
}

async function loadProfile() {
  try {
    currentUser = await request("/api/users/me");
    trainingLabs = {
      ...trainingLabs,
      ...(currentUser.labs || {})
    };
    const user = await request(getProfileApiUrl());
    fillProfile(user);
  } catch (_error) {
    window.location.href = "/login";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const formData = new FormData(form);

  try {
    const user = await request("/api/users/me", {
      method: "PATCH",
      body: formData
    });

    fillProfile(user);
    form.elements.profileImage.value = "";
    updateMessage(window.CYA_I18N.t("profile.saved"));
  } catch (error) {
    updateMessage(error.message, true);
  }
});

getCountryForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const formData = new FormData(getCountryForm);
  const nextCountry = String(formData.get("country") || "").trim();
  const nextCity = String(formData.get("city") || "").trim();

  if (!nextCountry || !nextCity) {
    getCountryMessage.textContent = window.CYA_I18N.t("profile.getLabValidation");
    getCountryMessage.classList.add("is-error");
    return;
  }

  try {
    const params = new URLSearchParams({
      country: nextCountry,
      city: nextCity
    });

    const payload = await request(`/api/users/me/location?${params.toString()}`, {
      method: "GET"
    });

    fillProfile(payload.user);
    getCountryMessage.textContent = window.CYA_I18N.t("profile.getLabSuccess", {
      query: `?${params.toString()}`
    });
    getCountryMessage.classList.remove("is-error");
  } catch (error) {
    getCountryMessage.textContent = error.message;
    getCountryMessage.classList.add("is-error");
  }
});

logoutButton.addEventListener("click", async () => {
  await request("/api/logout", {
    method: "POST"
  });
  window.location.href = "/login";
});

bindAutocomplete(formCountryInput, formCityInput, countryOptions, cityOptions);
bindAutocomplete(
  getLabCountryInput,
  getLabCityInput,
  getCountryOptions,
  getCityOptions
);

loadProfile();

document.addEventListener("cya:language-changed", () => {
  if (loadedUser) {
    fillProfile(loadedUser);
  }
});
