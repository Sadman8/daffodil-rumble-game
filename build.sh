#!/bin/bash
# Builds vaffodil-rumble.apk with the plain Android tools. Needs ANDROID_HOME, Java, VERSION (a whole number) and the signing key in $KEY with $KEY_PASS.
set -euo pipefail; cd "$(dirname "$0")"
BT=$(ls -d "$ANDROID_HOME"/build-tools/3[5-9]* | sort -V | head -1); JAR="$ANDROID_HOME/platforms/android-35/android.jar"; O=out; rm -rf $O; mkdir -p $O/classes $O/assets
cp -r www $O/assets/www; sed -i "s/APP_VERSION = 0/APP_VERSION = $VERSION/" $O/assets/www/index.html; grep -q "APP_VERSION = $VERSION" $O/assets/www/index.html
"$BT/aapt2" compile --dir res -o $O/res.zip
"$BT/aapt2" link -o $O/base.apk -I "$JAR" --manifest AndroidManifest.xml -A $O/assets --min-sdk-version 24 --target-sdk-version 35 --version-code "$VERSION" --version-name "1.0.$VERSION" $O/res.zip
javac -source 11 -target 11 -Xlint:-options -cp "$JAR" -d $O/classes $(find java -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$JAR" --output $O $(find $O/classes -name '*.class')
(cd $O && zip -q base.apk classes.dex)
"$BT/zipalign" -f -p 4 $O/base.apk $O/aligned.apk
"$BT/apksigner" sign --ks "$KEY" --ks-type PKCS12 --ks-pass env:KEY_PASS --out $O/vaffodil-rumble.apk $O/aligned.apk
"$BT/apksigner" verify --print-certs $O/vaffodil-rumble.apk; ls -l $O/vaffodil-rumble.apk
