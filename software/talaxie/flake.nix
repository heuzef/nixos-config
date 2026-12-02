{
  description = "FHS environment to run the prebuilt Talaxie binary on NixOS";

  # Usage (from this directory):
  #   nix run
  # The binary is executed from the current working directory (not from the
  # read-only store copy), so the bundled updater can still write next to it.

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { self, nixpkgs }:
    let
      system = "x86_64-linux";
      pkgs = nixpkgs.legacyPackages.${system};

      # The code generator (codegen/ruxie-codegen.jar) targets Java 21 and
      # Ruxie needs a full JDK (javac), not just a JRE.
      jdk = pkgs.jdk21;

      talaxie = pkgs.buildFHSEnv {
        name = "talaxie";

        targetPkgs = pkgs: with pkgs; [
          # Requested dependencies (Debian names in comments)
          dbus                # libdbus-1-3
          libxkbcommon        # libxkbcommon-x11-0 (provides libxkbcommon-x11.so.0)
          xdg-desktop-portal  # xdg-desktop-portal

          # Libraries dlopen()ed at runtime by egui/winit/wgpu
          stdenv.cc.cc.lib    # libgcc_s
          libGL
          libglvnd
          vulkan-loader
          wayland
          xorg.libX11
          xorg.libxcb
          xorg.libXcursor
          xorg.libXi
          xorg.libXrender
          xorg.libXrandr

          # Java toolchain used by the code generator
          jdk
        ];

        # Ruxie looks up RUXIE_JAVA_HOME, then JAVA_HOME, then java from PATH
        profile = ''
          export JAVA_HOME=${jdk.home}
          export RUXIE_JAVA_HOME=${jdk.home}
        '';

        runScript = pkgs.writeShellScript "talaxie-run" ''
          if [ ! -x ./Talaxie ]; then
            echo "talaxie: run this from the directory containing the Talaxie binary" >&2
            exit 1
          fi
          exec ./Talaxie "$@"
        '';
      };
    in
    {
      packages.${system}.default = talaxie;

      apps.${system}.default = {
        type = "app";
        program = "${talaxie}/bin/talaxie";
      };
    };
}
