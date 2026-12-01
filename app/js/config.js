export const config = Object.freeze({
  apiBaseUrl: new URLSearchParams(location.search).get("api") || "mock://chez-nours",
  propertySlug: "chez-nours",
  environment: "Prévisualisation",
});
