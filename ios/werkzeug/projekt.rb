#!/usr/bin/env ruby
# Erzeugt ios/Gecko.xcodeproj neu. Nur nötig, wenn eine Swift-Datei dazukommt oder wegfällt: Dann hier eintragen und laufen lassen.
#
#     gem install xcodeproj
#     ruby ios/werkzeug/projekt.rb
require 'fileutils'
require 'xcodeproj'

IOS = File.expand_path('..', __dir__)
ORT = "#{IOS}/Gecko.xcodeproj"
QUELLEN = %w[App Fenster Bruecke Dateien Speicher Erinnerungen]
FASSUNG = '2600' # Xcode 26

FileUtils.rm_rf(ORT)
projekt = Xcodeproj::Project.new(ORT, false, 56)
angaben = projekt.new_file('Angaben.xcconfig')
app = projekt.new_target(:application, 'Gecko', :ios, '16.0', nil, :swift)
pruefung = projekt.new_target(:ui_test_bundle, 'GeckoPruefung', :ios, '16.0', nil, :swift)
pruefung.add_dependency(app)
[app, pruefung].each do |t|
  t.frameworks_build_phase.clear
  t.build_configurations.each { |k| k.build_settings.clear }
end
projekt.frameworks_group.remove_from_project

# Dateien
gruppe = projekt.main_group.new_group('Gecko', 'Gecko')
QUELLEN.each { |n| app.add_file_references([gruppe.new_file("#{n}.swift")]) }
gruppe.new_file('Info.plist')
symbole = gruppe.new_file('Assets.xcassets')
datenschutz = gruppe.new_file('PrivacyInfo.xcprivacy')
datenschutz.last_known_file_type = 'text.xml'
app.add_resources([symbole, datenschutz])
www = gruppe.new_file('www') # als ganzer Ordner, den bauen.py füllt
www.last_known_file_type = 'folder'
www.explicit_file_type = nil
app.add_resources([www])
pruefung.add_file_references([projekt.main_group.new_group('GeckoPruefung', 'GeckoPruefung').new_file('Pruefung.swift')])

# Einstellungen
BEIDE = {
  'SDKROOT' => 'iphoneos', 'IPHONEOS_DEPLOYMENT_TARGET' => '16.0', 'TARGETED_DEVICE_FAMILY' => '1', 'SWIFT_VERSION' => '5.0',
  'CURRENT_PROJECT_VERSION' => '1', 'CODE_SIGN_STYLE' => 'Automatic', 'CLANG_ENABLE_MODULES' => 'YES',
  'ENABLE_USER_SCRIPT_SANDBOXING' => 'YES', 'ALWAYS_SEARCH_USER_PATHS' => 'NO'
}
JE = {
  'Debug' => {
    'SWIFT_ACTIVE_COMPILATION_CONDITIONS' => 'DEBUG', 'SWIFT_OPTIMIZATION_LEVEL' => '-Onone', 'ONLY_ACTIVE_ARCH' => 'YES',
    'ENABLE_TESTABILITY' => 'YES', 'DEBUG_INFORMATION_FORMAT' => 'dwarf', 'GCC_OPTIMIZATION_LEVEL' => '0'
  },
  'Release' => {
    'SWIFT_COMPILATION_MODE' => 'wholemodule', 'SWIFT_OPTIMIZATION_LEVEL' => '-O', 'VALIDATE_PRODUCT' => 'YES',
    'DEBUG_INFORMATION_FORMAT' => 'dwarf-with-dsym'
  }
}
projekt.build_configurations.each do |k|
  k.base_configuration_reference = angaben
  k.build_settings = BEIDE.merge(JE[k.name])
end
app.build_configurations.each do |k|
  k.build_settings = {
    'PRODUCT_NAME' => 'Gecko', 'INFOPLIST_FILE' => 'Gecko/Info.plist', 'GENERATE_INFOPLIST_FILE' => 'NO',
    'ASSETCATALOG_COMPILER_APPICON_NAME' => 'AppIcon',
    'ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES' => 'Fett Krone Leopard Riese Tag',
    'LD_RUNPATH_SEARCH_PATHS' => ['$(inherited)', '@executable_path/Frameworks']
  }
end
pruefung.build_configurations.each do |k|
  k.build_settings = {
    'PRODUCT_NAME' => 'GeckoPruefung', 'PRODUCT_BUNDLE_IDENTIFIER' => '$(inherited).pruefung', 'GENERATE_INFOPLIST_FILE' => 'YES',
    'TEST_TARGET_NAME' => 'Gecko',
    'LD_RUNPATH_SEARCH_PATHS' => ['$(inherited)', '@executable_path/Frameworks', '@loader_path/Frameworks']
  }
end

projekt.root_object.development_region = 'de'
projekt.root_object.known_regions = %w[de Base]
# Immer dieselben Kennungen, damit sich im Vergleich nur ändert, was sich geändert hat. Erst im zweiten Durchgang stehen alle fest
2.times { projekt.predictabilize_uuids }
app, pruefung = projekt.targets
projekt.root_object.attributes = {
  'BuildIndependentTargetsInParallel' => 'YES', 'LastSwiftUpdateCheck' => FASSUNG, 'LastUpgradeCheck' => FASSUNG,
  'TargetAttributes' => { pruefung.uuid => { 'TestTargetID' => app.uuid } }
}
projekt.save

# Zwei Zeilen, die erst neuere Projektformate kennen
datei = "#{ORT}/project.pbxproj"
File.write(datei, File.readlines(datei).grep_v(/minimizedProjectReferenceProxies|preferredProjectObjectVersion/).join)

schema = Xcodeproj::XCScheme.new
schema.add_build_target(app)
schema.set_launch_target(app)
schema.add_test_target(pruefung)
schema.save_as(ORT, 'Gecko', true)
