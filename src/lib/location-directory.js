const LOCATION_DIRECTORY = [
  {
    country: "Latvia",
    cities: ["Riga", "Liepaja", "Daugavpils", "Jelgava", "Jurmala", "Ventspils", "Cesis", "Sigulda"]
  },
  {
    country: "Lithuania",
    cities: ["Vilnius", "Kaunas", "Klaipeda", "Siauliai", "Panevezys", "Alytus", "Palanga"]
  },
  {
    country: "Estonia",
    cities: ["Tallinn", "Tartu", "Narva", "Parnu", "Viljandi", "Rakvere"]
  },
  {
    country: "Finland",
    cities: ["Helsinki", "Espoo", "Tampere", "Turku", "Oulu", "Vantaa"]
  },
  {
    country: "Sweden",
    cities: ["Stockholm", "Gothenburg", "Malmo", "Uppsala", "Vasteras", "Linkoping"]
  },
  {
    country: "Norway",
    cities: ["Oslo", "Bergen", "Trondheim", "Stavanger", "Kristiansand"]
  },
  {
    country: "Denmark",
    cities: ["Copenhagen", "Aarhus", "Odense", "Aalborg", "Esbjerg"]
  },
  {
    country: "Germany",
    cities: ["Berlin", "Hamburg", "Munich", "Frankfurt", "Cologne", "Stuttgart"]
  },
  {
    country: "Netherlands",
    cities: ["Amsterdam", "Rotterdam", "The Hague", "Utrecht", "Eindhoven"]
  },
  {
    country: "Poland",
    cities: ["Warsaw", "Krakow", "Gdansk", "Wroclaw", "Poznan", "Lodz"]
  }
];

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function getCountries(query = "") {
  const search = normalize(query);
  return LOCATION_DIRECTORY
    .map((entry) => entry.country)
    .filter((country) => !search || normalize(country).includes(search))
    .slice(0, 10);
}

function getCities(country, query = "") {
  const search = normalize(query);
  const entry = LOCATION_DIRECTORY.find((item) => normalize(item.country) === normalize(country));
  if (!entry) {
    return [];
  }

  return entry.cities.filter((city) => !search || normalize(city).includes(search)).slice(0, 10);
}

function getDefaultCity(country) {
  return getCities(country)[0] || "";
}

function isKnownCountry(country) {
  return LOCATION_DIRECTORY.some((entry) => normalize(entry.country) === normalize(country));
}

function isKnownCity(country, city) {
  return getCities(country).some((entry) => normalize(entry) === normalize(city));
}

module.exports = {
  LOCATION_DIRECTORY,
  getCountries,
  getCities,
  getDefaultCity,
  isKnownCountry,
  isKnownCity
};
