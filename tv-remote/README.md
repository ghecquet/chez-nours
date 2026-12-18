# Télécommande du guide Chez Nours

Cette intégration locale transmet les flèches, OK et Retour reçus via HDMI‑CEC à Kiosk Chromium lorsque son statut indique que le guide Chez Nours est affiché. Elle utilise l’adaptateur HDMI‑CEC déjà ouvert par Home Assistant et le port local `8080` de Kiosk Chromium.

1. Avec Samba Share ou Studio Code Server, copiez `custom_components/chez_nours_tv_remote` dans le dossier de configuration de Home Assistant. Le chemin final doit être `/config/custom_components/chez_nours_tv_remote/manifest.json`.
2. Ajoutez `chez_nours_tv_remote:` sur une ligne à la racine de `configuration.yaml`, au même niveau que `hdmi_cec:` et `rest_command:`.
3. Redémarrez Home Assistant. Affichez le guide sur HDMI 2 avec l’action `rest_command.chez_nours_afficher_guide`.
4. Depuis l’accueil, appuyez sur **Bas**, puis **OK**. Le guide doit sélectionner puis ouvrir **À découvrir**. Appuyez sur **Retour** pour revenir à l’accueil. Certaines télécommandes réservent Retour au téléviseur. Dans ce cas, le bouton **Accueil** du guide se valide avec OK.

Si la vérification de configuration affiche `Integration not found`, vérifiez que `manifest.json` et `__init__.py` sont directement dans `custom_components/chez_nours_tv_remote/`, à côté du dossier des autres intégrations personnalisées. Après une première copie, Home Assistant peut encore utiliser sa liste d’intégrations mise en cache. Utilisez `ha core check` dans **Terminal & SSH** pour lancer une nouvelle vérification, puis redémarrez Core si elle réussit. [Structure des intégrations Home Assistant](https://developers.home-assistant.io/docs/creating_integration_file_structure/) · [Vérification en ligne de commande](https://www.home-assistant.io/common-tasks/os/#running-a-configuration-check-from-the-cli)

Le relais lit les trames brutes `pycec` au format observé sur cette installation et ignore la copie sans adresse de la télé (`ff:44:…`). Une mise à jour de pyCEC ou de Kiosk Chromium qui change ce format ou l’API peut nécessiter une adaptation. Évitez de modifier le niveau du journal `pycec` avec `logger.set_level` pendant que le relais tourne, car il utilise les messages de niveau `debug`.

Pour désactiver le relais, retirez `chez_nours_tv_remote:` de `configuration.yaml` et redémarrez Home Assistant.
