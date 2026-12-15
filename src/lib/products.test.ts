import { beforeEach, describe, expect, it, vi } from "vitest";

// Stand-ins for the database, so no real MongoDB is needed: updateOne is the
// conditional "take stock" update, bulkWrite is how releaseStock gives it back.
const updateOne = vi.fn();
const bulkWrite = vi.fn();
vi.mock("@/lib/db", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/Product", () => ({ ProductModel: { updateOne, bulkWrite } }));

const { reserveStock } = await import("./products");

const taken = { modifiedCount: 1 };
const short = { modifiedCount: 0 };

/** The lines releaseStock gave back, as { productId, quantity }. */
function releasedLines() {
  return bulkWrite.mock.calls.flatMap(([operations]) =>
    operations.map(({ updateOne: op }: { updateOne: { filter: { id: string }; update: { $inc: { stock: number } } } }) => ({
      productId: op.filter.id,
      quantity: op.update.$inc.stock,
    }))
  );
}

const items = [
  { productId: "a", quantity: 2 },
  { productId: "b", quantity: 1 },
  { productId: "c", quantity: 3 },
];

describe("reserveStock", () => {
  beforeEach(() => {
    updateOne.mockReset();
    bulkWrite.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("reserves every line and gives nothing back", async () => {
    updateOne.mockResolvedValue(taken);

    await expect(reserveStock(items)).resolves.toBeNull();
    expect(updateOne).toHaveBeenCalledTimes(3);
    expect(bulkWrite).not.toHaveBeenCalled();
  });

  it("gives back the lines already taken when one falls short", async () => {
    updateOne.mockResolvedValueOnce(taken).mockResolvedValueOnce(short);

    await expect(reserveStock(items)).resolves.toBe("b");
    expect(updateOne).toHaveBeenCalledTimes(2);
    expect(releasedLines()).toEqual([{ productId: "a", quantity: 2 }]);
  });

  it("gives back the lines already taken when the database fails part way", async () => {
    updateOne.mockResolvedValueOnce(taken).mockRejectedValueOnce(new Error("connection reset"));

    await expect(reserveStock(items)).rejects.toThrow("connection reset");
    // Only "a": whether "b"'s own update landed is unknown, so it isn't touched.
    expect(releasedLines()).toEqual([{ productId: "a", quantity: 2 }]);
  });

  it("reports the original error even if giving back also fails", async () => {
    updateOne.mockResolvedValueOnce(taken).mockRejectedValueOnce(new Error("connection reset"));
    bulkWrite.mockRejectedValueOnce(new Error("still down"));

    await expect(reserveStock(items)).rejects.toThrow("connection reset");
    expect(console.error).toHaveBeenCalledWith(
      "Could not give back stock after a failed reservation:",
      [{ productId: "a", quantity: 2 }],
      expect.any(Error)
    );
  });

  it("gives back only once when releasing after a shortfall fails", async () => {
    updateOne.mockResolvedValueOnce(taken).mockResolvedValueOnce(short);
    bulkWrite.mockRejectedValueOnce(new Error("still down"));

    await expect(reserveStock(items)).rejects.toThrow("still down");
    expect(bulkWrite).toHaveBeenCalledTimes(1);
  });

  it("gives nothing back when the very first line fails", async () => {
    updateOne.mockRejectedValueOnce(new Error("connection reset"));

    await expect(reserveStock(items)).rejects.toThrow("connection reset");
    // releaseStock returns early on an empty list, so bulkWrite never runs.
    expect(bulkWrite).not.toHaveBeenCalled();
  });
});
