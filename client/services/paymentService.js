import api from "./api.js";

export const confirmOrderPayment = async (
  orderId,
  paymentIntentId
) => {
  if (!orderId) {
    throw new Error("Order ID is required.");
  }

  if (!paymentIntentId) {
    throw new Error(
      "Payment intent ID is required."
    );
  }

  const response = await api.post(
    `/payments/orders/${orderId}/confirm`,
    {
      paymentIntentId,
    }
  );

  return response.data;
};
