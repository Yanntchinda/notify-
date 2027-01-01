# Serveur de cotations : état de préparation

## Ce qui est prêt dans ce dépôt

Le serveur Node enregistre une demande et ajoute, dans la même sauvegarde de sa base, un envoi de notification en attente. Lorsqu'un serveur SMTP et `ADMIN_EMAIL` sont configurés, il tente l'envoi en arrière-plan ; les échecs restent en attente et sont retentés, y compris après redémarrage si la base a été conservée. Un arrêt après acceptation SMTP mais avant sauvegarde peut produire un doublon. L'acceptation SMTP ne garantit pas la livraison en boîte de réception.

Une connexion et une réponse valide du serveur sont requises pour créer une nouvelle cotation. Les anciennes demandes locales restent sur l'appareil ; aucune migration automatique n'est faite.

## Ce qui manque avant toute mise en production

- Choisir et configurer un hébergement permanent, un domaine HTTPS, une base et un stockage persistants pour les photos, avec sauvegardes restaurables et surveillance.
- Relier l'APK au serveur distant et tester l'authentification dans l'application mobile et sur le web ; les identifiants SMTP et administrateur ne doivent jamais être intégrés à l'APK ou au dépôt.
- Préserver les anciennes demandes locales et prévoir une reprise sûre en cas de réponse réseau incertaine, sans création de doublons. Aucune nouvelle cotation hors ligne ne doit être créée.
- Sécuriser l'authentification, les rôles, la récupération de compte et les fichiers avant d'accueillir des clients. Les comptes de démonstration actuels et leur backend local ne conviennent pas à la production. Vérifier notamment le rattachement des demandes anonymes avant d'exposer des données client.
- Configurer un fournisseur SMTP et une adresse d'expédition vérifiée ; le destinataire demandé est `info@travex-global-forwarding.com`. Tester les notifications, les erreurs et les reprises avec des données fictives avant tout usage réel.
- Configurer les réponses du tableau de bord et leur visibilité pour le bon client ; tester l'isolation des comptes et la gestion des pièces jointes.
- Définir avec le responsable de l'activité la sélection et l'envoi aux compagnies maritimes. Les données personnelles, adresses, VIN et photos ne doivent pas être inclus par défaut.

Le serveur existant reste une base de développement. Cette préparation ne signifie pas que le système est déployé, sécurisé pour une exploitation commerciale, ou qu'un e-mail réel est envoyé actuellement.
