; PenSync köhnə PenSync v9-un yerini tutur.
; Quraşdırma "Programs\PenSync" qovluğuna gedir (v9-un yeri).
!macro preInit
  SetRegView 64
  WriteRegExpandStr HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation "$LOCALAPPDATA\Programs\PenSync"
  SetRegView 32
  WriteRegExpandStr HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation "$LOCALAPPDATA\Programs\PenSync"
!macroend

; Kompüterdə PenSync v9 varsa (onun "Uninstall\PenSync" qeydi ilə tanınır), əvvəlcə onu bağla və sil.
; v9-un dərs faylları (.pensync) və ayarları (%LOCALAPPDATA%\PenSync) silinmir.
!macro customInit
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PenSync" "DisplayName"
  StrCmp $0 "" pensync_no_v9
    nsExec::Exec 'taskkill /F /IM PenSync.exe'
    nsExec::Exec 'taskkill /F /IM EkranLovhesi.exe'
    Sleep 800
    Delete "$DESKTOP\PenSync.lnk"
    Delete "$SMSTARTUP\PenSync.lnk"
    Delete "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\PenSync.lnk"
    RMDir /r "$SMPROGRAMS\PenSync"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "PenSync"
    DeleteRegKey HKCU "Software\Classes\.pensync"
    DeleteRegKey HKCU "Software\Classes\PenSync.Project"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PenSync"
    RMDir /r "$LOCALAPPDATA\Programs\PenSync"
  pensync_no_v9:
!macroend
