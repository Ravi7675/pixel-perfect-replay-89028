export const AREAS = ["Whitefield","Marathahalli","Brookefield","ITPL","Bellandur","Koramangala","Indiranagar","HSR Layout"] as const;
export const ADMIN_EMAIL = "ravivarma96890@gmail.com";
export const ADMIN_WHATSAPP: string | null = "+91 7204767554";
export const ORDER_STEPS = ["Placed","Preparing","Out for Delivery","Delivered"] as const;
export type OrderItem = { dish_id: string; name: string; price: number; qty: number; is_veg: boolean };
