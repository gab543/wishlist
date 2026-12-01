# Herbier

Wishlist personnelle privée, avec création d’accès visiteurs par code unique, connexion nominative et administration protégée.

## Démarrage local

Prérequis : Node.js 20 ou plus récent. L’application n’ajoute pas de client Supabase : le serveur utilise l’API REST Supabase intégrée à Node.

1. Créer un projet Supabase, puis exécuter [`supabase/schema.sql`](supabase/schema.sql) dans son SQL Editor.
2. Copier `.env.example` vers `.env`.
3. Renseigner `ADMIN_PASSWORD` (16 caractères minimum), `SESSION_SECRET` (valeur aléatoire d’au moins 32 caractères), `SUPABASE_URL` et `SUPABASE_SECRET_KEY`.
4. Lancer `npm start`, puis ouvrir `http://localhost:3000`.
5. Ouvrir `/admin`, se connecter et créer un code de partage. Il est montré une seule fois : le copier pour le transmettre.

## Ajouter un produit depuis une intégration

Le serveur accepte un produit JSON via `POST /api/integrations/products`. La requête doit inclure `Authorization: Bearer <PRODUCT_INGEST_KEY>` et `Content-Type: application/json`. Générez une clé aléatoire d’au moins 32 caractères (par exemple `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`), puis renseignez la même valeur dans `PRODUCT_INGEST_KEY` de `.env` en local et dans les variables d’environnement Vercel. Redémarrez ou redéployez après l’avoir ajoutée. Ne placez jamais cette clé dans le navigateur, une URL ou un dépôt Git.

Exemple PowerShell avec `curl.exe` :

```powershell
curl.exe -X POST 'https://mon-site.example/api/integrations/products' `
  -H 'Authorization: Bearer <PRODUCT_INGEST_KEY>' `
  -H 'Content-Type: application/json' `
  --data-raw '{"name":"Lampe de lecture","description":"Lampe compacte à pince","imageUrl":"https://boutique.example/lampe.jpg","price":24.90,"category":"Maison","shopUrl":"https://boutique.example/lampe","variants":[{"label":"Lot de 2","price":39.90}]}'
```

`name` est obligatoire. `description`, `imageUrl`, `price`, `category`, `shopUrl` et `variants` sont facultatifs ; les URL doivent être en HTTPS, et un produit peut avoir jusqu’à huit variantes. En cas de succès, la réponse `201` contient le produit enregistré avec son identifiant. Le serveur le sauvegarde dans Supabase avec les autres articles.

À chaque visite, les proches choisissent « Connexion » et saisissent leur nom et leur code personnel à 4 chiffres. Lors de leur première visite, ils choisissent « Première visite » et remplissent dans l’ordre le code privé de la wishlist, leur nom, un code à 4 chiffres, puis sa confirmation. Un nom ne peut être utilisé que pour un seul accès ; plusieurs personnes peuvent choisir le même code. Le navigateur peut préremplir le nom, mais il reste modifiable. Les codes personnels sont hachés côté serveur. Les tentatives sont limitées ; ce code à 4 chiffres offre une protection plus faible qu’un mot de passe long et sert uniquement à un accès en lecture seule. En cas d’oubli, l’administrateur peut renouveler le code de partage, ce qui oblige tous les proches à recréer leur accès.

À sa première connexion, chaque proche peut indiquer son budget total, ou continuer sans le préciser. Cette préférence est enregistrée avec son compte et place les cadeaux accessibles avec ce budget en premier ; elle ne retire aucun article de la wishlist. Le menu « Ordre d’affichage » permet aussi de trier du moins cher au plus cher ; sans budget enregistré, cet ordre est appliqué par défaut. Les articles sans prix restent en fin de liste.

Les visiteurs peuvent ajouter des articles à leur panier. Une réservation reste active jusqu’à ce que son propriétaire la retire ; les autres visiteurs ne voient alors plus l’article, avec une actualisation de la liste toutes les 15 secondes. Après confirmation d’achat, l’article reste visible pour tous avec le statut « Acheté ». Les variantes de prix restent indicatives : le panier réserve l’article entier sans imposer de format. Si tu as déjà configuré Supabase, exécute à nouveau `supabase/schema.sql` dans le SQL Editor pour créer la table et les fonctions atomiques de réservation. Renouveler le code libère les réservations en cours mais conserve les achats confirmés.

Le code courant reste consultable dans l’espace administrateur. Il est conservé chiffré dans Supabase avec une clé dérivée de `SESSION_SECRET`, en plus de son hash utilisé pour la validation. Pour un code déjà présent dans la base avant cette mise à jour, générez-en un nouveau pour activer son affichage persistant.

La clé Supabase secrète reste uniquement dans l’environnement du serveur : ne la place jamais dans le navigateur ni dans une variable `NEXT_PUBLIC_*`. Une ancienne clé `service_role` fonctionne aussi, mais la clé secrète `sb_secret_...` est préférable.

## Importer les anciennes données JSON

Si la wishlist existe déjà dans `data/wishlist.json`, configure d’abord `.env` et exécute `npm run migrate:json` avant de lancer l’application. La commande importe les données uniquement si la base ne contient pas encore de wishlist. Elle ne remplace jamais une wishlist déjà présente.

## Déploiement sur Vercel

Importer le dépôt dans Vercel et définir `ADMIN_PASSWORD`, `SESSION_SECRET`, `SUPABASE_URL` et `SUPABASE_SECRET_KEY` dans les variables d’environnement du projet. Le point d’entrée `server.ts` lance le serveur Node ; le stockage durable est assuré par Supabase, pas par les fichiers de l’instance Vercel.

La table contient l’état de cette wishlist personnelle dans une seule ligne JSONB, y compris les comptes visiteurs (codes personnels hachés côté serveur). RLS est activé et aucun accès n’est accordé aux rôles `anon` et `authenticated` ; seul le serveur accède à la base avec sa clé secrète. Après cette mise à jour, les personnes ayant un ancien compte visiteur doivent le recréer avec le code de partage.

Le rate limiting actuel est conservé en mémoire par instance. Il convient à un usage personnel, mais n’est pas partagé entre plusieurs instances Vercel.

## Fonctionnalités

- Les images et liens de boutiques doivent utiliser HTTPS.
- Un lien de boutique HTTPS peut préremplir le nom, la description, l’image et le prix lorsque la page publie ces métadonnées. Certains sites bloquent la lecture automatique ; les champs restent modifiables. La récupération refuse les destinations réseau privées.
- Chaque article peut avoir un prix à l’unité et jusqu’à 8 variantes nommées avec leur propre prix.
- Aucun article de démonstration ni donnée factice n’est inclus.
