import { useState, useEffect } from 'react';

interface PaymentData {
  amount: number;
  currency: string;
  product: string;
  tax: number;
  total: number;
}

export const usePaymentData = () => {
  const [paymentData, setPaymentData] = useState<PaymentData>({
    amount: 4900, // 49€ en centimes
    currency: 'eur',
    product: 'Licence Pro',
    tax: 980, // 9.80€ en centimes
    total: 5880, // 58.80€ en centimes
  });

  const updateAmount = (newAmount: number) => {
    // newAmount est déjà en centimes
    const amountInCents = newAmount;
    const tax = Math.round(amountInCents * 0.2); // 20% de TVA
    const total = amountInCents + tax;
    setPaymentData(prev => ({
      ...prev,
      amount: amountInCents,
      tax,
      total
    }));
  };

  const updateCurrency = (newCurrency: string) => {
    setPaymentData(prev => ({
      ...prev,
      currency: newCurrency
    }));
  };

  const updateProduct = (newProduct: string) => {
    setPaymentData(prev => ({
      ...prev,
      product: newProduct,
    }));
  };

  return {
    paymentData,
    updateAmount,
    updateCurrency,
    updateProduct,
  };
};
