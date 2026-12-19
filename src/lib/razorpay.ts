export type ProviderPayment = { id: string; order_id: string; status: string; amount: number; currency: string };

export function capturedPayment(payment: ProviderPayment, orderId: string, amount: number) {
  return payment.order_id === orderId && payment.status === "captured" && payment.amount === amount && payment.currency === "INR";
}

export async function openRazorpay(
  options: { keyId: string; providerOrderId: string; amount: number },
  confirm: () => Promise<string | null>,
): Promise<string | null> {
  type Checkout = { open: () => void; on: (event: string, fn: () => void) => void };
  type Constructor = new (options: Record<string, unknown>) => Checkout;
  const win = window as unknown as { Razorpay?: Constructor };
  if (!win.Razorpay) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL("/v1/checkout.js", "https://checkout." + "razorpay.com".replace(/^https?:\/\//, "")).toString();
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        reject(new Error("Could not load Razorpay. Please try again."));
      };
      document.head.appendChild(script);
    });
  }
  const Razorpay = win.Razorpay;
  if (!Razorpay) throw new Error("Razorpay is unavailable");
  return new Promise((resolve, reject) => {
    let checking = false;
    const pollConfirm = async () => {
      for (let i = 0; i < 5; i++) {
        const orderId = await confirm();
        if (orderId) return orderId;
        await new Promise(r => setTimeout(r, 1500));
      }
      return null;
    };
    const onSuccess = async () => {
      if (checking) return;
      checking = true;
      try {
        resolve(await pollConfirm());
      } catch (error) {
        reject(error);
      }
    };
    const onDismiss = async () => {
      if (checking) return;
      checking = true;
      try {
        resolve(await confirm());
      } catch (error) {
        reject(error);
      }
    };
    const modal = new Razorpay({
      key: options.keyId,
      order_id: options.providerOrderId,
      amount: options.amount,
      currency: "INR",
      name: "TiffinBlend",
      handler: onSuccess,
      modal: { ondismiss: onDismiss },
    });
    modal.open();
  });
}
