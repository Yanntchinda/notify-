# PWA publique avec FormSubmit

## Construction séparée

Exécuter `npm run build:pwa`. Le site statique est créé dans `artifacts/pwa/`, répertoire généré ignoré par Git. C'est ce dossier (et non `public/`) qui doit être publié sur un hébergeur statique à la racine du domaine. La configuration `formSubmitPwa` n'est injectée que dans cette copie ; `npm run build:android` continue d'utiliser la configuration et les parcours mobiles existants.

La PWA démarre sur Accueil et propose Accueil, Expédition et Contact. Les liens vers les comptes, la connexion et l'administration ne sont pas proposés. Les URL correspondantes reviennent à l'accueil. Ceci est une séparation d'interface, pas une mesure de sécurité de l'API mobile : le serveur de l'APK doit protéger séparément ses routes et données.

Le contenu et les tarifs inclus sont statiques : pour les actualiser il faut reconstruire et redéployer la PWA. Les cotations et messages sont transmis à `https://formsubmit.co/info@travex-global-forwarding.com` par formulaire multipart classique. Les photos sélectionnées (max. 5 Mo dans l'interface) sont jointes au formulaire ; aucun fichier n'est préalablement envoyé au serveur de l'APK. Le navigateur est redirigé chez FormSubmit, qui peut demander une vérification supplémentaire. L'application ne prétend pas avoir reçu la demande ni garanti la réception du mail.

## Activation et vérifications indispensables avant publication

1. Vérifier et accepter les conditions, la politique de confidentialité et les durées de conservation de FormSubmit : les données clients, coordonnées et photos lui sont transmises. Adapter les mentions d'information et la conformité aux lois applicables.
2. Publier sur le domaine HTTPS choisi, puis envoyer un formulaire de test avec des données fictives. À la première utilisation, FormSubmit peut envoyer à la boîte de destination un message d'activation : le propriétaire doit l'ouvrir et valider l'adresse. Ne jamais envoyer de mot de passe dans le dépôt ou la conversation.
3. Après activation, refaire des tests complets : sans photo et avec photo JPEG, PNG et HEIC lorsque disponible ; vérifier le contenu, la pièce jointe, le destinataire, les courriers indésirables, la vérification anti-robot et la réponse aux utilisateurs dans les trois langues. Les tests automatisés locaux interceptent la soumission mais ne prouvent ni le fonctionnement du prestataire ni la réception réelle.
4. Tester hors ligne, délai réseau, annulation et retour navigateur. Un échec après transmission peut avoir un résultat incertain ; il ne faut pas renvoyer automatiquement. Les images ne sont pas conservées dans l'archive FormSubmit d'après sa documentation : prévoir un processus de sauvegarde des e-mails et pièces jointes.
5. L'absence de serveur propre ne garantit ni disponibilité du prestataire ni livraison des e-mails. Surveiller la boîte et prévoir un canal alternatif en cas de panne.

Pour un domaine personnalisé sur Cloudflare Pages, ajouter le domaine dans le projet Pages avant de configurer son DNS ; un sous-domaine peut généralement pointer par CNAME. Ne pas modifier ni supprimer les enregistrements MX de la messagerie LWS. Le domaine racine peut nécessiter l'utilisation de Cloudflare comme DNS : examiner les enregistrements existants avant tout changement de serveurs DNS. Aucun compte, DNS ou hébergement n'est configuré par ce dépôt.
