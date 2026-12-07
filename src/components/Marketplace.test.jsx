import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Marketplace from "./Marketplace";
import api from "../api";

jest.mock("../api", () => ({
  __esModule: true,
  default: { get: jest.fn() },
  errorMessage: (error) => error.message,
  rupees: (paise) => `INR ${paise / 100}`
}));
const response = {
  data: { savedTools: [{ _id: "one", name: "Tractor", type: "Tractors", price: 7000, city: "Pune", description: "Test", imageUrl: "/image" }], pagination: { total: 14, pages: 3 } },
  headers: { "server-timing": "search;dur=2.40" }
};
beforeEach(() => { api.get.mockReset(); api.get.mockResolvedValue(response); });

test("uses one server query per search and page, without owner lookups", async () => {
  render(<MemoryRouter><Marketplace kind="tool" /></MemoryRouter>);
  await screen.findByText("Tractor");
  expect(api.get).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText("City"), { target: { value: "Pune" } });
  fireEvent.click(screen.getByText("Apply filters"));
  await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
  expect(api.get.mock.calls[1][1].params).toEqual(expect.objectContaining({ city: "Pune", page: 1, limit: 6 }));
  await waitFor(() => expect(screen.getByText("Next").disabled).toBe(false));
  fireEvent.click(screen.getByText("Next"));
  await waitFor(() => expect(api.get.mock.calls[2][1].params.page).toBe(2));
  await screen.findByText("Page 2 of 3");
  await waitFor(() => expect(screen.queryByText("Finding listings...")).toBeNull());
  expect(api.get.mock.calls.every(([url]) => url === "/api/tool")).toBe(true);
});

test("surfaces API errors and can retry", async () => {
  api.get.mockRejectedValueOnce(new Error("Search is temporarily unavailable"));
  render(<MemoryRouter><Marketplace kind="tool" /></MemoryRouter>);
  expect((await screen.findByRole("alert")).textContent).toContain("Search is temporarily unavailable");
  fireEvent.click(screen.getByText("Retry"));
  await screen.findByText("Tractor");
  expect(api.get).toHaveBeenCalledTimes(2);
});
