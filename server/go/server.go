package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"math"
	"math/rand"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/joho/godotenv"
	"github.com/stripe/stripe-go/v72"
	"github.com/stripe/stripe-go/v72/paymentintent"
)

// getProductsMap retourne la source unique des produits avec leurs prix en centimes
func getProductsMap() map[string]struct {
	Name  string
	Price int64 // cents
} {
	return map[string]struct {
		Name  string
		Price int64
	}{
		"basic":      {Name: "Produit Basic", Price: 1499},
		"pro":        {Name: "Produit Pro", Price: 4900},
		"enterprise": {Name: "Produit Enterprise", Price: 12900},
		"chaussure":  {Name: "Chaussure", Price: 7999},
		"telephone":  {Name: "Téléphone", Price: 14999},
		"ordinateur": {Name: "Ordinateur", Price: 59999},
	}
}

// CinetPayInitiateRequest représente la requête pour initier un paiement CinetPay
type CinetPayInitiateRequest struct {
	ProductID   string  `json:"productId"`
	Amount      float64 `json:"amount"`
	Phone       string  `json:"phone"`
	Name        string  `json:"name"`
	Email       string  `json:"email"`
	Description string  `json:"description"`
}

// CinetPayResponse représente la réponse de l'API CinetPay
type CinetPayResponse struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Data    struct {
		PaymentURL string `json:"payment_url"`
	} `json:"data"`
}

// CinetPayWebhookPayload représente le payload du webhook CinetPay
type CinetPayWebhookPayload struct {
	CpmResult     string `json:"cpm_result"`
	TransactionID string `json:"transaction_id"`
	PaymentMethod string `json:"payment_method"`
	CpmAmount     string `json:"cpm_amount"`
	CpmCurrency   string `json:"cpm_currency"`
}

// ErrorResponse représente une réponse d'erreur standardisée
type ErrorResponse struct {
	Error struct {
		Message string `json:"message"`
	} `json:"error"`
}

// ErrorResponseMessage crée une réponse d'erreur standardisée
func ErrorResponseMessage(message string) ErrorResponse {
	var resp ErrorResponse
	resp.Error.Message = message
	return resp
}

// generateTransactionID génère un ID de transaction unique pour CinetPay
func generateTransactionID(prefix string) string {
	rand.Seed(time.Now().UnixNano())
	hash := sha256.Sum256([]byte(fmt.Sprintf("%s-%d-%d", prefix, time.Now().UnixNano(), rand.Intn(10000))))
	return prefix + "-" + hex.EncodeToString(hash[:])[:16]
}

// handleProducts expose la liste des produits
func handleProducts(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, http.StatusText(http.StatusMethodNotAllowed), http.StatusMethodNotAllowed)
		return
	}
	prods := getProductsMap()
	type Product struct {
		ID         string `json:"id"`
		Name       string `json:"name"`
		PriceCents int64  `json:"priceCents"`
	}
	out := make([]Product, 0, len(prods))
	for id, p := range prods {
		out = append(out, Product{ID: id, Name: p.Name, PriceCents: p.Price})
	}
	writeJSON(w, out)
}

// handleConfig retourne la configuration nécessaire au frontend
func handleConfig(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, http.StatusText(http.StatusMethodNotAllowed), http.StatusMethodNotAllowed)
		return
	}
	writeJSON(w, struct {
		PublishableKey string `json:"publishableKey"`
	}{
		PublishableKey: os.Getenv("STRIPE_PUBLISHABLE_KEY"),
	})
}

// handleCreatePaymentIntent crée un PaymentIntent Stripe
func handleCreatePaymentIntent(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, http.StatusText(http.StatusMethodNotAllowed), http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		ProductID string `json:"productId"`
		Quantity  int    `json:"quantity"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSONErrorMessage(w, "Requête invalide", http.StatusBadRequest)
		return
	}

	if req.ProductID == "" || req.Quantity <= 0 {
		writeJSONErrorMessage(w, "Produit ou quantité invalide", http.StatusBadRequest)
		return
	}

	products := getProductsMap()
	product, ok := products[req.ProductID]
	if !ok {
		writeJSONErrorMessage(w, "Produit non trouvé", http.StatusNotFound)
		return
	}

	amount := product.Price * int64(req.Quantity)
	params := &stripe.PaymentIntentParams{
		Amount:                  stripe.Int64(amount),
		Currency:                stripe.String("eur"),
		AutomaticPaymentMethods: &stripe.PaymentIntentAutomaticPaymentMethodsParams{Enabled: stripe.Bool(true)},
	}

	pi, err := paymentintent.New(params)
	if err != nil {
		log.Printf("Erreur PaymentIntent: %v", err)
		writeJSONErrorMessage(w, "Erreur lors de la création du paiement", http.StatusInternalServerError)
		return
	}

	writeJSON(w, struct {
		ClientSecret string `json:"clientSecret"`
	}{ClientSecret: pi.ClientSecret})
}

func main() {
	// Charger les variables d'environnement
	err := godotenv.Load()
	if err != nil {
		log.Fatal("Erreur au chargement du fichier .env")
	}

	// Initialisation du générateur de nombres aléatoires
	rand.Seed(time.Now().UnixNano())

	// Configuration de la clé API Stripe
	stripe.Key = os.Getenv("STRIPE_SECRET_KEY")

	// For sample support and debugging, not required for production:
	stripe.SetAppInfo(&stripe.AppInfo{
		Name:    "stripe-samples/accept-a-payment/payment-element",
		Version: "0.0.1",
		URL:     "https://github.com/stripe-samples",
	})

	// Middleware CORS
	corsMiddleware := func(h http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Access-Control-Allow-Origin", "*")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")

			if r.Method == "OPTIONS" {
				w.WriteHeader(http.StatusOK)
				return
			}

			h.ServeHTTP(w, r)
		})
	}

	http.Handle("/", http.FileServer(http.Dir(os.Getenv("STATIC_DIR"))))
	http.HandleFunc("/config", handleConfig)
	http.HandleFunc("/create-payment-intent", handleCreatePaymentIntent)
	http.HandleFunc("/products", handleProducts)
	http.HandleFunc("/mobile/cinetpay/initiate", handleCinetPayInitiate)
	http.HandleFunc("/mobile/cinetpay/notify", handleCinetPayNotify)
	http.HandleFunc("/mobile/cinetpay/webhook", handleCinetPayWebhook)

	log.Println("server running at 0.0.0.0:4242")
	http.ListenAndServe("0.0.0.0:4242", corsMiddleware(http.DefaultServeMux))
}

// handleCinetPayWebhook gère les notifications de paiement CinetPay (webhook)
func handleCinetPayWebhook(w http.ResponseWriter, r *http.Request) {
	// Vérification de la méthode HTTP
	if r.Method != http.MethodPost {
		http.Error(w, "Méthode non autorisée", http.StatusMethodNotAllowed)
		return
	}

	// Décodage du corps de la requête
	var payload CinetPayWebhookPayload
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
		http.Error(w, "Format de requête invalide", http.StatusBadRequest)
		return
	}

	// Journalisation pour le débogage
	log.Printf("Webhook CinetPay reçu: %+v", payload)

	// Traitement en fonction du résultat du paiement
	if payload.CpmResult == "00" {
		// Paiement réussi
		log.Printf("Paiement réussi - Transaction ID: %s, Montant: %s %s",
			payload.TransactionID, payload.CpmAmount, payload.CpmCurrency)

		// TODO: Mettre à jour la base de données, envoyer un email de confirmation, etc.
		// Exemple: marquer la commande comme payée, créer une facture, etc.

	} else {
		// Paiement échoué ou annulé
		log.Printf("Paiement échoué - Transaction ID: %s, Code: %s, Méthode: %s",
			payload.TransactionID, payload.CpmResult, payload.PaymentMethod)
	}

	// Répondre à CinetPay pour confirmer la réception
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{
		"code":    "200",
		"message": "Webhook traité avec succès",
	})
}

// handleCinetPayInitiate gère l'initialisation d'un paiement CinetPay
func handleCinetPayInitiate(w http.ResponseWriter, r *http.Request) {
	// Vérification de la méthode HTTP
	if r.Method != http.MethodPost {
		http.Error(w, "Méthode non autorisée", http.StatusMethodNotAllowed)
		return
	}

	// Décodage du corps de la requête
	var req CinetPayInitiateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSONErrorMessage(w, "Requête invalide", http.StatusBadRequest)
		return
	}

	// Validation minimale: amount > 0 (productId optionnel pour le mode libre)
	if req.Amount <= 0 {
		writeJSONErrorMessage(w, "Montant invalide", http.StatusBadRequest)
		return
	}

	// Récupération du produit si fourni (mode catalogue). Sinon, mode libre.
	var (
		desc   string
		amount = req.Amount
	)
	desc = strings.TrimSpace(req.Description)
	if req.ProductID != "" {
		products := getProductsMap()
		p, exists := products[req.ProductID]
		if !exists {
			writeJSONErrorMessage(w, "Produit non trouvé", http.StatusNotFound)
			return
		}
		// Utiliser le prix du produit si le montant n'est pas spécifié ou est incorrect
		if amount <= 0 {
			amount = float64(p.Price) / 100 // Conversion des centimes en unité monétaire
		}
		if desc == "" {
			desc = fmt.Sprintf("Paiement pour %s", p.Name)
		}
	}
	if desc == "" {
		desc = "Paiement mobile"
	}

	// Téléphone requis par CinetPay: normalisation et validation
	phone := strings.TrimSpace(req.Phone)
	if phone == "" {
		writeJSONErrorMessage(w, "Numéro de téléphone requis", http.StatusBadRequest)
		return
	}
	phone = strings.TrimPrefix(phone, "+")
	phone = strings.ReplaceAll(phone, " ", "")
	// Si le numéro commence par 0, on le remplace par l'indicatif par défaut (225 pour la Côte d'Ivoire)
	if strings.HasPrefix(phone, "0") {
		phone = "225" + phone[1:]
	}
	// Vérification du format du numéro
	if len(phone) < 8 || len(phone) > 16 {
		writeJSONErrorMessage(w, "Numéro de téléphone invalide", http.StatusBadRequest)
		return
	}

	// Création de l'ID de transaction unique
	transactionID := generateTransactionID("CINETPAY")

	// Préparation de la requête vers l'API CinetPay
	currency := os.Getenv("CINETPAY_ALLOWED_CURRENCY")
	if currency == "" {
		currency = "XAF"
	}

	// CinetPay exige un amount entier pour certaines devises (XOF/XAF/GNF)
	requiresInteger := currency == "XOF" || currency == "XAF" || currency == "GNF"
	var amountForApi interface{}
	if requiresInteger {
		amt := int64(math.Round(amount))
		if amt <= 0 {
			writeJSONErrorMessage(w, "Montant invalide (entier requis)", http.StatusBadRequest)
			return
		}
		amountForApi = amt
	} else {
		amountForApi = amount
	}
	// Champs client
	name := strings.TrimSpace(req.Name)
	if name == "" {
		name = "Client"
	}
	email := strings.TrimSpace(req.Email)

	payload := map[string]interface{}{
		"apikey":                os.Getenv("CINETPAY_API_KEY"),
		"site_id":               os.Getenv("CINETPAY_SITE_ID"),
		"transaction_id":        transactionID,
		"amount":                amountForApi,
		"currency":              currency,
		"description":           desc,
		"return_url":            os.Getenv("CINETPAY_RETURN_URL"),
		"cancel_url":            os.Getenv("CINETPAY_CANCEL_URL"),
		"notify_url":            os.Getenv("CINETPAY_NOTIFY_URL"),
		"customer_name":         name,
		"customer_phone_number": phone,
		"channels":              "ALL",
	}
	if email != "" {
		payload["customer_email"] = email
	}

	// Conversion en JSON
	jsonPayload, err := json.Marshal(payload)
	if err != nil {
		log.Printf("Erreur lors de la sérialisation de la requête CinetPay: %v", err)
		writeJSONErrorMessage(w, "Erreur interne", http.StatusInternalServerError)
		return
	}

	log.Printf("Envoi à CinetPay - Payload: %s", string(jsonPayload))

	// Envoi de la requête à CinetPay
	client := &http.Client{}
	reqCinetPay, err := http.NewRequest("POST", "https://api-checkout.cinetpay.com/v2/payment", bytes.NewBuffer(jsonPayload))
	if err != nil {
		log.Printf("Erreur lors de la création de la requête CinetPay: %v", err)
		writeJSONErrorMessage(w, "Erreur lors de la création de la requête de paiement", http.StatusInternalServerError)
		return
	}
	reqCinetPay.Header.Set("Content-Type", "application/json")
	reqCinetPay.Header.Set("Accept", "application/json")

	resp, err := client.Do(reqCinetPay)
	if err != nil {
		log.Printf("Erreur lors de l'appel à l'API CinetPay: %v", err)
		writeJSONErrorMessage(w, "Erreur lors de la communication avec le service de paiement", http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()

	// Lecture de la réponse
	var result map[string]interface{}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		log.Printf("Erreur lors de la lecture de la réponse CinetPay: %v", err)
		writeJSONErrorMessage(w, "Erreur lors du traitement de la réponse du service de paiement", http.StatusInternalServerError)
		return
	}

	// Vérification de la réponse
	if resp.StatusCode != http.StatusOK {
		log.Printf("Erreur CinetPay (HTTP %d): %v", resp.StatusCode, result)
		// Propager les détails CinetPay au client pour diagnostic
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusBadGateway)
		_ = json.NewEncoder(w).Encode(map[string]interface{}{
			"error": map[string]interface{}{
				"message": fmt.Sprintf("Erreur du service de paiement (HTTP %d)", resp.StatusCode),
				"gateway": result,
			},
		})
		return
	}

	// Extraction de l'URL de paiement
	data, ok := result["data"].(map[string]interface{})
	if !ok {
		log.Printf("Format de réponse CinetPay invalide: %v", result)
		writeJSONErrorMessage(w, "Format de réponse inattendu du service de paiement", http.StatusInternalServerError)
		return
	}

	paymentURL, ok := data["payment_url"].(string)
	if !ok || paymentURL == "" {
		log.Printf("URL de paiement manquante dans la réponse: %v", result)
		writeJSONErrorMessage(w, "URL de paiement manquante dans la réponse", http.StatusInternalServerError)
		return
	}

	// Envoi de la réponse au client
	response := map[string]interface{}{
		"code":        "201",
		"message":     "Paiement initié avec succès",
		"redirectUrl": paymentURL,
		"data": map[string]string{
			"payment_url": paymentURL,
		},
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

// handleCinetPayNotify gère les notifications de paiement CinetPay (alias pour la rétrocompatibilité)
func handleCinetPayNotify(w http.ResponseWriter, r *http.Request) {
	handleCinetPayWebhook(w, r)
}

func writeJSON(w http.ResponseWriter, v interface{}) {
	var buf bytes.Buffer
	if err := json.NewEncoder(&buf).Encode(v); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		log.Printf("json.NewEncoder.Encode: %v", err)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	if _, err := io.Copy(w, &buf); err != nil {
		log.Printf("io.Copy: %v", err)
		return
	}
}

func writeJSONError(w http.ResponseWriter, v interface{}, code int) {
	w.WriteHeader(code)
	writeJSON(w, v)
}

func writeJSONErrorMessage(w http.ResponseWriter, message string, code int) {
	var resp ErrorResponse
	resp.Error.Message = message
	writeJSONError(w, resp, code)
}
