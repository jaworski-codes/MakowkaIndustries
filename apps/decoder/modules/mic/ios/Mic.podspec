Pod::Spec.new do |s|
  s.name           = 'Mic'
  s.version        = '1.0.0'
  s.summary        = 'Microphone level for the Fala decoder'
  s.author         = 'Fala'
  s.homepage       = 'https://github.com/jaworski-codes'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,swift}'
end
