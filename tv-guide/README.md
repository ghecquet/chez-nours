# Guide TV de Chez Nours

Le dossier contient une application web autonome pour la Hisense. Elle fonctionne avec les flèches du clavier, Entrée et Échap, ainsi qu’à la souris ou au toucher. La télécommande peut utiliser les mêmes commandes si les touches transmises par HDMI‑CEC arrivent dans Chromium.

## Affichage sur la Hisense

Le guide est prévu pour `https://chez-nours.com/tv-guide/` sur GitHub Pages. Kiosk Chromium Display peut ouvrir cette URL à la demande via son API locale.

1. Dans `configuration.yaml`, ajoutez la commande ci-dessous. Si la section `rest_command:` existe déjà, ajoutez-y seulement `chez_nours_afficher_guide`.

   ```yaml
   rest_command:
     chez_nours_afficher_guide:
       url: "http://127.0.0.1:8080/launch_url"
       method: POST
       content_type: "application/json"
       payload: '{"url":"https://chez-nours.com/tv-guide/"}'
   ```

2. Redémarrez Home Assistant. Une fois Kiosk Chromium Display démarré, exécutez `rest_command.chez_nours_afficher_guide` dans **Outils de développement → Actions**. Si le module répond `404`, essayez `/url` à la place de `/launch_url`. Les deux chemins figurent dans les documentations du projet selon la version. [API du module](https://github.com/rhythmcreative/Kiosk-chromium/tree/main/haoskiosk#rest-api) · [Documentation du dépôt](https://github.com/rhythmcreative/Kiosk-chromium#-rest-api-endpoints)
3. Sélectionnez HDMI 2 sur la Hisense, puis vérifiez les flèches, OK et Retour. Un clavier USB branché au Pi permet de tester les mêmes interactions séparément.

Dans une automatisation d’arrivée, appelez cette commande avant de réveiller la TV et de sélectionner HDMI 2. Chaque appel ouvre le guide sur son écran d’accueil.

## Personnalisation

`guide-config.js` permet de personnaliser les consignes du logement et du départ. Les champs vides affichent un renvoi vers l’hôte. Les consignes sont des listes de phrases courtes.

Le guide GitHub Pages et son fichier de configuration sont publics. Gardez les identifiants Wi-Fi, les codes igloohome et les données de réservation hors des fichiers publiés. [Documentation GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

Les idées de sortie proviennent de l’[office de tourisme de Cauterets](https://www.cauterets.com/les-activites/).
