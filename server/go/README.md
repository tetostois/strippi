# Serveur de Paiement Stripe en Go

Ce serveur fournit une API pour gérer les paiements via Stripe dans votre application.

## Prérequis

- Go 1.21 ou supérieur
- Compte Stripe (mode test ou production)
- Clés API Stripe (secrète et publique)

## Installation

1. Clonez le dépôt :
   ```bash
   git clone [URL_DU_REPO]
   cd server/go
   ```

2. Installez les dépendances :
   ```bash
   go mod download
   ```

3. Copiez le fichier d'environnement d'exemple et configurez-le :
   ```bash
   cp .env.example .env
   ```
   
   Modifiez le fichier `.env` avec vos clés Stripe et autres paramètres.

## Configuration

Le fichier `.env` doit contenir les variables suivantes :

```
STRIPE_SECRET_KEY=votre_cle_secrete_stripe
STRIPE_PUBLISHABLE_KEY=votre_cle_publique_stripe
PORT=8080
FRONTEND_URL=http://localhost:3000
```

## Démarrage du serveur

```bash
go run main.go
```

Le serveur démarrera sur le port spécifié dans le fichier `.env` (8080 par défaut).

## API Endpoints

### Créer une intention de paiement

**URL** : `POST /create-payment-intent`

**Corps de la requête** :
```json
{
  "amount": 1000,
  "currency": "eur"
}
```

**Réponse en cas de succès** :
```json
{
  "clientSecret": "pi_3Np4..."
}
```

### Vérifier l'état du serveur

**URL** : `GET /health`

**Réponse** :
```json
{
  "status": "ok",
  "version": "1.0.0"
}
```

## Intégration avec le frontend

1. Installez la bibliothèque Stripe.js dans votre application frontend :
   ```bash
   npm install @stripe/stripe-js
   ```

2. Initialisez Stripe avec votre clé publique :
   ```javascript
   import { loadStripe } from '@stripe/stripe-js';
   
   const stripePromise = loadStripe('votre_cle_publique_stripe');
   ```

3. Utilisez le `clientSecret` retourné par l'API pour confirmer le paiement côté client.

## Sécurité

- Ne committez jamais votre fichier `.env` dans le contrôle de version
- Utilisez toujours HTTPS en production
- Limitez les origines autorisées pour CORS en production

## Déploiement

Le serveur peut être déployé sur n'importe quelle plateforme supportant Go, comme :
- Google Cloud Run
- AWS Lambda avec API Gateway
- Heroku
- Un serveur dédié

## Licence

MIT
