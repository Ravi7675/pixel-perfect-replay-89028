import { createServerFn } from "@tanstack/react-start";
import { locationLookupSchema } from "./geocoding";

// Public lookup: returns only public map data, never user accounts or saved addresses.
export const lookupLocation = createServerFn({ method: "POST" })
  .inputValidator((input) => locationLookupSchema.parse(input))
  .handler(async ({ data }) => {
    const { lookupMap } = await import("./geocoding.server");
    return lookupMap(data);
  });