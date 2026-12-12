param(
    [Parameter(Mandatory=$true)] [string] $JavaHome,
    [Parameter(Mandatory=$true)] [string] $Platform,
    [Parameter(Mandatory=$true)] [string] $BuildTools,
    [Parameter(Mandatory=$true)] [string] $Keystore,
    [string] $Output = "$PSScriptRoot/build/yejian.apk"
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:JAVA_HOME = (Resolve-Path -LiteralPath $JavaHome).Path
$Platform = (Resolve-Path -LiteralPath $Platform).Path
$BuildTools = (Resolve-Path -LiteralPath $BuildTools).Path
$Keystore = (Resolve-Path -LiteralPath $Keystore).Path
if (!$env:YEJIAN_SIGNING_PASSWORD) { throw 'Set YEJIAN_SIGNING_PASSWORD for the supplied keystore.' }
$Output = [IO.Path]::GetFullPath($Output)
$Scratch = Join-Path ([IO.Path]::GetTempPath()) ('yejian-build-' + [guid]::NewGuid())
$Assets = Join-Path $Scratch 'assets/reader'
$Classes = Join-Path $Scratch 'classes'
$Dex = Join-Path $Scratch 'dex'
$Jar = Join-Path $Platform 'android.jar'
New-Item -ItemType Directory -Force $Assets,$Classes,$Dex,(Split-Path -Parent $Output) | Out-Null
Push-Location $PSScriptRoot
try {
    npm.cmd ci --ignore-scripts --no-audit --no-fund
    node prepare.mjs $Assets
    & "$BuildTools/aapt2.exe" compile --dir res -o "$Scratch/res.zip"
    & "$BuildTools/aapt2.exe" link -I $Jar --manifest AndroidManifest.xml -o "$Scratch/unsigned.apk" "$Scratch/res.zip"
    $Sources = Get-ChildItem src -Filter '*.java' | Select-Object -ExpandProperty FullName
    $BootClasspath = "$BuildTools/core-lambda-stubs.jar;$Jar"
    & "$env:JAVA_HOME/bin/javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath $BootClasspath -d $Classes @Sources
    & "$env:JAVA_HOME/bin/jar.exe" cf "$Scratch/classes.jar" -C $Classes .
    & "$BuildTools/d8.bat" --lib $Jar --min-api 26 --output $Dex "$Scratch/classes.jar"
    # The JDK packager writes forward slashes in archive paths on Windows.
    & "$env:JAVA_HOME/bin/jar.exe" uf "$Scratch/unsigned.apk" -C $Scratch assets -C $Dex classes.dex
    & "$BuildTools/zipalign.exe" -f 4 "$Scratch/unsigned.apk" "$Scratch/aligned.apk"
    & "$BuildTools/apksigner.bat" sign --ks $Keystore --ks-pass env:YEJIAN_SIGNING_PASSWORD --out "$Scratch/signed.apk" "$Scratch/aligned.apk"
    & "$BuildTools/apksigner.bat" verify --verbose "$Scratch/signed.apk"
    Copy-Item -LiteralPath "$Scratch/signed.apk" -Destination $Output -Force
    Get-FileHash -LiteralPath $Output -Algorithm SHA256
} finally {
    Pop-Location
    $ResolvedScratch = (Resolve-Path -LiteralPath $Scratch).Path
    $TempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
    if ($ResolvedScratch.StartsWith($TempRoot + 'yejian-build-', [StringComparison]::OrdinalIgnoreCase)) {
        Remove-Item -LiteralPath $ResolvedScratch -Recurse -Force
    }
}
