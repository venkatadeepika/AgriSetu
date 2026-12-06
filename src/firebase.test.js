jest.mock("firebase/app", () => ({
  initializeApp: jest.fn(() => ({ name: "test-app" })),
}));

jest.mock("firebase/auth", () => ({
  getAuth: jest.fn(() => ({ name: "test-auth" })),
}));

const variables = {
  REACT_APP_API_KEY: "test-key",
  REACT_APP_AUTH_DOMAIN: "test.firebaseapp.com",
  REACT_APP_PROJECT_ID: "test-project",
  REACT_APP_APP_ID: "test-app-id",
};

const originalValues = Object.fromEntries(
  Object.keys(variables).map((key) => [key, process.env[key]])
);

beforeEach(() => {
  Object.assign(process.env, variables);
  jest.resetModules();
});

afterEach(() => {
  Object.entries(originalValues).forEach(([key, value]) => {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  });
});

test("initializes Firebase using the supplied web app environment configuration", () => {
  const { initializeApp } = require("firebase/app");
  const { getAuth } = require("firebase/auth");
  const { authentication } = require("./firebase");

  expect(initializeApp).toHaveBeenCalledWith(
    expect.objectContaining({
      apiKey: variables.REACT_APP_API_KEY,
      authDomain: variables.REACT_APP_AUTH_DOMAIN,
      projectId: variables.REACT_APP_PROJECT_ID,
      appId: variables.REACT_APP_APP_ID,
    })
  );
  expect(getAuth).toHaveBeenCalledWith({ name: "test-app" });
  expect(authentication).toEqual({ name: "test-auth" });
});

test("reports missing configuration before initializing Firebase", () => {
  delete process.env.REACT_APP_API_KEY;
  process.env.REACT_APP_PROJECT_ID = " ";
  const { initializeApp } = require("firebase/app");

  expect(() => require("./firebase")).toThrow(
    "Missing Firebase configuration: REACT_APP_API_KEY, REACT_APP_PROJECT_ID"
  );
  expect(initializeApp).not.toHaveBeenCalled();
});
