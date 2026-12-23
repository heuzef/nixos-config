# Heuzef Nixos-Config

## INIT
* Change configuration : ``sudo nano /etc/nixos/configuration.nix`` :
   * set networking.hostName
   * set necessary packages : ``git, age, sops``
   * create Sops Age folder : ``mkdir -p ~/.config/sops/age/``
   * install AGE private key for SOPS in ``~/.config/sops/age/keys.txt`` with permissions : ``chmod 700 ~/.config/sops ~/.config/sops/age ; chmod 600 ~/.config/sops/age/keys.txt``
   * rebuild and reboot : ``sudo nixos-rebuild boot ; reboot``
* Clone GIT repo : ``mkdir ~/GIT ; cd ~/GIT ; git clone https://github.com/heuzef/nixos-config.git``
* If needed, generate hardware config :  ``sudo nixos-generate-config --show-hardware-config > hardware/computer.nix``
* Process install and reboot : ``sudo nixos-rebuild switch --flake "/home/heuzef/GIT/nixos-config#$(hostname)" ; reboot``
* Update GIT repo url : ``cd ~/GIT/nixos-config/ ; git remote set-url origin git@github.com:heuzef/nixos-config.git``
* Push hardware config
* Deploy AppImages : ``sh ~/GIT/nixos-config/appimages_deploy.sh``
* Sync fonts : ``mkdir -p ~/.local/share/fonts/ ; ln -s ~/GIT/nixos-config/fonts/* ~/.local/share/fonts/``
* Apply manual configuration (check mynixos.com to improve later) :
    * Check Audio
    * Configure Tiles (Meta + T)
    * Keyboard (model, numlock, Layout)
    * Disable Lock screen delay
    * Disable power management
    * Config Trashbin
    * Set defaults app
    * Set auto-launch app
* Setup softwares :
    * Firefox
    * Seafile client
    * NAPS2
    * Hayase (Extensions)
* Import configs files :
    * Import keybinds.kksrc
    * Import Ferdium config
    * Import Prusa config
    * Import OBS config
