Pod::Spec.new do |s|
  s.name           = 'Mic'
  s.version        = '1.0.0'
  s.summary        = 'Microphone level and ggwave frame decoding for the Fala decoder'
  s.author         = 'Fala'
  s.homepage       = 'https://github.com/jaworski-codes'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'HEADER_SEARCH_PATHS' => '"$(PODS_TARGET_SRCROOT)/ggwave/include"',
    'CLANG_CXX_LANGUAGE_STANDARD' => 'c++17',
  }
  s.source_files = '**/*.{h,m,swift,cpp,hpp}'
  s.public_header_files = 'FalaGgwave.h'
  s.libraries = 'c++'
end
