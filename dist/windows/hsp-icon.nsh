; Tauri gives .hsp files the icon of the app, and Explorer keeps showing the old one until it is told.
!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "Software\Classes\hailstorm-app.hsp\DefaultIcon" "" "$\"$INSTDIR\hsp.ico$\",0"
  !insertmacro UPDATEFILEASSOC
!macroend
