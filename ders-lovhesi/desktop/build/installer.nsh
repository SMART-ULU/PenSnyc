; Köhnə PenSync v9 "Programs\PenSync" qovluğundadır. Yeni versiyanı ayrıca qovluğa qoyuruq ki, köhnəni pozmasın.
!macro preInit
  SetRegView 64
  WriteRegExpandStr HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation "$LOCALAPPDATA\Programs\PenSync10"
  SetRegView 32
  WriteRegExpandStr HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation "$LOCALAPPDATA\Programs\PenSync10"
!macroend
