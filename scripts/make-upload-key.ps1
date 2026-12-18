# Creates ONE upload keystore for both apps and writes android/key.properties (git-ignored) for each.
$ErrorActionPreference = "Stop"
$repo = "C:\Deskteam360\MR Hot Deals"
$dir  = "$env:USERPROFILE\keystores"
$jks  = "$dir\mrhotdeals-upload.jks"
$keytool = "$env:LOCALAPPDATA\Programs\Android Studio\jbr\bin\keytool.exe"
if (Test-Path $jks) { throw "$jks already exists - not overwriting it." }
New-Item -ItemType Directory -Force $dir | Out-Null

$s1 = Read-Host "Choose a keystore password (min 6 chars)" -AsSecureString
$s2 = Read-Host "Type it again" -AsSecureString
$p1 = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s1))
$p2 = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s2))
if ($p1 -ne $p2 -or $p1.Length -lt 6) { throw "Passwords differ or are too short." }

& $keytool -genkeypair -v -keystore $jks -storetype JKS -keyalg RSA -keysize 2048 -validity 10000 `
  -alias upload -storepass $p1 -keypass $p1 -dname "CN=Mr. Hot Deals, O=Mr. Hot Deals, C=US"
if ($LASTEXITCODE -ne 0) { throw "keytool failed" }

$props = "storePassword=$p1`nkeyPassword=$p1`nkeyAlias=upload`nstoreFile=$($jks -replace '\\','/')`n"
foreach ($app in "mobile_user","mobile_merchant") {
  [IO.File]::WriteAllText("$repo\apps\$app\android\key.properties", $props)
}
Write-Host "`nDone. Keystore: $jks"
Write-Host "BACK UP this .jks file and the password (password manager). Lose them = no more app updates."
& $keytool -list -v -keystore $jks -storepass $p1 | Select-String "SHA1:|SHA256:"
