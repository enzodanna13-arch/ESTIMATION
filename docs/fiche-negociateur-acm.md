# Fiche négociateur — Étude de marché ACM avec Claude

Marche à suivre pour réaliser une estimation ACM complète (ventes réelles +
concurrents + invendus) en s'appuyant sur Cadastre.com et l'outil d'estimation.

## Une fois pour toutes (installation, ~5 min)

1. Créez un compte sur **claude.ai** (la formule **gratuite** suffit pour démarrer).
2. Ajoutez le **connecteur Cadastre.com** : Réglages → **Connecteurs** →
   ajouter l'adresse `https://mcp.cadastre.com/mcp` → connectez-vous avec votre
   **compte Cadastre.com** dans la fenêtre qui s'ouvre, puis « Autoriser ».
3. Créez un **Projet** nommé **« Étude ACM — CENTURY 21 Icaza »**.
4. Ouvrez les **Instructions** du projet et **collez le prompt officiel**
   (fichier `projet-acm-prompt.md`). Enregistrez.

> Astuce : tout le monde colle **exactement le même prompt** → toutes les
> études sont uniformes.

## Pour chaque estimation (le workflow)

1. **Dans l'outil d'estimation** (⚖️ Estimation ACM — balance) : saisissez le
   bien (adresse, surface, pièces, DPE, atouts…) et ajoutez ses **photos**.
2. Cliquez sur **« 📋 Fiche pour Claude »** → **Copier**.
3. **Dans votre Projet Claude** : collez la fiche, **joignez les photos** du
   bien, envoyez. Claude réalise l'étude et renvoie :
   - 3 **vendus** (DVF), 3 **à vendre** (concurrents), 3 **invendus** (+3 mois),
   - + un **bloc d'import** (entre `===ACM-IMPORT-DEBUT===` et `…FIN===`).
4. **Copiez le bloc d'import** et revenez dans l'outil → bouton
   **« 📥 Importer l'étude ACM »** → collez → **Importer**.
5. Les comparables se placent sur la **balance** (Vendus / À vendre / Invendus).
   Ajustez les **poids** si besoin ; le **prix d'équilibre** s'affiche en direct,
   avec la **ligne rouge des invendus** (prix trop haut).
6. Onglet **« 📄 Dossier »** → vérifiez, modifiez si besoin, **téléchargez le PDF**.

## Bon à savoir

- **Limite de la formule gratuite** : le nombre de messages par jour est
  limité. Pour un usage intensif, passez en **Claude Pro** (~20 $/mois).
- **Cadastre.com reste votre abonnement** : c'est lui qui donne accès aux
  données (DVF + annonces). Claude ne fait que les récupérer et les mettre en
  forme.
- Claude **n'invente rien** : s'il manque une donnée, elle reste vide — à vous
  de compléter ou d'ajuster dans l'outil.
