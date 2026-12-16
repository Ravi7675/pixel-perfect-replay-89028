import { createContext, useContext, useState, type ReactNode } from "react";
import type { CustomerPlace } from "./customerLocation";

const PlaceContext = createContext<{ place: CustomerPlace | null; setPlace: (place: CustomerPlace | null) => void } | null>(null);

// Exact GPS/address suggestions stay in memory until the customer explicitly saves a Doorstep.
export function CustomerPlaceProvider({ children }: { children: ReactNode }) {
  const [place, setPlace] = useState<CustomerPlace | null>(null);
  return <PlaceContext.Provider value={{ place, setPlace }}>{children}</PlaceContext.Provider>;
}

export function useCustomerPlace() {
  const context = useContext(PlaceContext);
  if (!context) throw new Error("CustomerPlaceProvider is missing");
  return context;
}