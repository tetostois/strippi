import { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';

interface PaymentIntentResponse {
  clientSecret: string;
}

interface ConfigResponse {
  publishableKey: string;
}

export const useStripe = () => {
  const [stripe, setStripe] = useState<any>(null);
  const [elements, setElements] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const API = import.meta.env.VITE_API_URL || 'http://localhost:4242';

  // Charger la clé publique Stripe
  useEffect(() => {
    const loadConfig = async () => {
      try {
        const response = await fetch(`${API}/config`);
        if (!response.ok) throw new Error('Config HTTP error');
        const { publishableKey }: ConfigResponse = await response.json();
        const stripeInstance = await loadStripe(publishableKey);
        setStripe(stripeInstance);
        setLoading(false);
      } catch (err) {
        setError("Erreur lors du chargement de la configuration Stripe");
        setLoading(false);
      }
    };
    loadConfig();
  }, [API]);

  // Créer un PaymentIntent
  const createPaymentIntent = async (amount: number, currency: string) => {
    try {
      const response = await fetch(`${API}/create-payment-intent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount,
          currency: currency.toUpperCase(),
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.error?.message || 'Erreur serveur');
      }

      const { clientSecret }: PaymentIntentResponse = await response.json();
      return clientSecret;
    } catch (err) {
      setError("Erreur lors de la création du PaymentIntent");
      throw err;
    }
  };

  return {
    stripe,
    elements,
    loading,
    error,
    createPaymentIntent,
  };
};
