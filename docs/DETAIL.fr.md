# X (Twitter)

Consultez fil d'accueil, mentions, profils, fils de discussion et recherche récente sur X (Twitter) depuis DeepSeek Harness, et publiez réponses et jusqu'à quatre images avec votre propre application OAuth 2.0 X ; l'API X facture chaque requête.

Ceci n'est pas un plugin officiel de X ou DeepSeek.

## Utilisation

1. Créez une application sur [console.x.com](https://console.x.com) (**Read and write**, **Native App**).
2. Activez **X (Twitter)** dans DSH et copiez l'adresse de rappel (`http://127.0.0.1:8787/callback`) dans Callback URI de votre application X.
3. Enregistrez votre **OAuth 2.0 Client ID**, cliquez sur **Connecter X** et définissez un budget mensuel sous **Coût**.
4. Toute publication ou suppression affiche d'abord un aperçu et une estimation.

## Limites

- **Quantité et taille** : 280 caractères pondérés max (CJK/emoji = 2, liens = 23), 4 images de 5 Mo max, pas de citations ; jusqu'à 100 éléments par lecture.
- **Limitation de débit** : Quotas X par tranche de 15 min sans réessai automatique ; cache local (1–10 min).
- **Connexion et droits** : Compte développeur X et Client ID requis ; URI de rappel exacte avec `127.0.0.1` (sans `localhost` ni `/` final).
- **Fraîcheur des données** : Temps réel avec cache court ; recherche et réponses limitées aux 7 derniers jours.
- **Fonctions non prises en charge** : Citations, vidéos, archive complète, notifications J'aime/repost/abonné, fil Pour vous et MP.
- **État du service** : Tarifs et quotas susceptibles d'évoluer côté X.
- **Coût** : Facturation à l'usage sur la console X (env. 0.005 USD par lecture, 0.015 USD par post ou 0.200 USD avec lien, 0.010 USD par suppression).
- **Confidentialité et stockage** : Jetons dans le coffre DSH (`X_OAUTH_TOKENS`) ou `tokens.json` (0600) ; journaux dans `~/.dsh/dsh-x` sans textes ni jetons.
- **Région et langue** : Disponible partout où X fonctionne ; interface en 9 langues.
- **Réseau** : Internet et port local libre (8787 par défaut) requis sur la même machine.
