import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrderTicket } from "@/components/trade/OrderTicket";
import { marketFeed } from "@/lib/market/feed";
import { formatINR } from "@/lib/money";
import { portfolioStore } from "@/lib/store/portfolioStore";

const pushMock = vi.fn();
const prefetchMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    replace: vi.fn(),
    prefetch: prefetchMock,
  }),
}));

describe("OrderTicket", () => {
  beforeEach(() => {
    window.localStorage.clear();
    pushMock.mockReset();
    portfolioStore.reset();
    marketFeed.injectPrice("INFY", 180000); // ₹1,800.00
    marketFeed.injectPrice("RELIANCE", 300000); // ₹3,000.00
    marketFeed.injectPrice("TCS", 400000); // ₹4,000.00
  });

  it("renders pre-filled symbol and updates live LTP and order value on tick", () => {
    render(<OrderTicket initialSymbol="INFY" initialSide="BUY" />);

    expect(screen.getByLabelText("Stock")).toHaveValue("INFY");
    expect(screen.getByRole("button", { name: "Buy INFY" })).toBeInTheDocument();

    const qtyInput = screen.getByLabelText("Quantity (shares)");
    fireEvent.change(qtyInput, { target: { value: "10" } });

    expect(screen.getByTestId("order-value")).toHaveTextContent(formatINR(1800000));

    act(() => {
      marketFeed.injectPrice("INFY", 185050); // ₹1,850.50
    });

    expect(screen.getByTestId("order-value")).toHaveTextContent(formatINR(1850500));
  });

  it("shows inline validation errors for 0, negative, decimal, insufficient cash, and overselling", () => {
    render(<OrderTicket initialSymbol="TCS" initialSide="BUY" />);

    const qtyInput = screen.getByLabelText("Quantity (shares)");
    const submitBtn = screen.getByRole("button", { name: "Buy TCS" });

    for (const invalidQty of ["0", "-5", "1.5"]) {
      fireEvent.change(qtyInput, { target: { value: invalidQty } });
      fireEvent.click(submitBtn);
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Quantity must be a positive whole number."
      );
      expect(portfolioStore.getSnapshot().orders).toHaveLength(0);
    }

    // Default balance is ₹10,00,000.00; 300 * ₹4,000.00 = ₹12,00,000.00
    fireEvent.change(qtyInput, { target: { value: "300" } });
    fireEvent.click(submitBtn);
    expect(screen.getByRole("alert")).toHaveTextContent(/Insufficient balance/i);
    expect(portfolioStore.getSnapshot().orders).toHaveLength(0);

    // Switch to SELL with 0 shares held
    fireEvent.click(screen.getByRole("button", { name: "Sell" }));
    fireEvent.change(qtyInput, { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Sell TCS" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/Insufficient shares/i);
    expect(portfolioStore.getSnapshot().orders).toHaveLength(0);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("executes exactly one order on rapid double-click submit", () => {
    render(<OrderTicket initialSymbol="RELIANCE" initialSide="BUY" />);

    const qtyInput = screen.getByLabelText("Quantity (shares)");
    fireEvent.change(qtyInput, { target: { value: "2" } });

    const submitBtn = screen.getByRole("button", { name: "Buy RELIANCE" });

    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    const orders = portfolioStore.getSnapshot().orders;
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({
      symbol: "RELIANCE",
      side: "BUY",
      qty: 2,
      executedPricePaise: 300000,
      totalValuePaise: 600000,
      status: "EXECUTED",
    });
    expect(pushMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith(
      `/orders/confirm?id=${encodeURIComponent(orders[0].id)}`
    );
    expect(screen.getByRole("button", { name: "Order Executed" })).toBeDisabled();
    // Form controls stay interactive (never permanently locked after execution)
    expect(screen.getByLabelText("Stock")).not.toBeDisabled();
    expect(screen.getByRole("button", { name: "Sell" })).not.toBeDisabled();
    expect(screen.getByLabelText("Quantity (shares)")).not.toBeDisabled();

    // Returning via bfcache (pageshow) unlocks the submit button cleanly
    act(() => {
      window.dispatchEvent(new Event("pageshow"));
    });
    expect(screen.getByRole("button", { name: "Buy RELIANCE" })).not.toBeDisabled();
  });
});
