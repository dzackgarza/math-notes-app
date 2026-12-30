emsdk := env("EMSDK", env("HOME") / ".cache/math-notes/emsdk")
vcpkg := env("VCPKG_ROOT", env("HOME") / ".cache/math-notes/vcpkg")
build := "core/build/wasm"

export EMSDK := emsdk
export PATH := emsdk / "upstream/emscripten" + ":" + env("PATH")

flutter := justfile_directory() / ".ci/flutter"
flutter_rev := "4cf24164269a5ebf0c16a028a00727d0e77bbb05"

[private]
_flutter-sdk:
    #!/usr/bin/env bash
    set -euo pipefail
    if [ ! -d "{{flutter}}" ]; then
      git clone --depth 1 --branch 3.47.0 https://github.com/flutter/flutter.git "{{flutter}}"
    fi
    test "$(git -C '{{flutter}}' rev-parse HEAD)" = '{{flutter_rev}}'
    '{{flutter}}/bin/flutter' precache --web

[doc("Build the Flutter web app against the engine and storage services.")]
[private]
web-build: engine-module
    mkdir -p hosts/web/src/engine/wasm
    cp {{build}}/web/engine.* {{build}}/web/engine_test.* hosts/web/src/engine/wasm/
    just _flutter-host

[doc("Build the Flutter host from an engine module in hosts/web/src/engine/wasm.")]
[private]
_flutter-host: _flutter-app _flutter-bridge

[doc("Build the Flutter app and its TikZ editor. Neither reads the engine module, so CI builds them alongside it.")]
[private]
_flutter-app: _flutter-sdk
    cmake -P core/cmake/TextFonts.cmake
    mkdir -p hosts/web/flutter/generated_fonts
    cp .ci/fonts/*.ttf hosts/web/flutter/generated_fonts/
    cd hosts/web/flutter && '{{flutter}}/bin/flutter' pub get --enforce-lockfile && '{{flutter}}/bin/flutter' build web --base-href /math-notes/ --no-web-resources-cdn --source-maps
    bun hosts/web/build-tikz.mjs

[doc("Build the bridge to the engine module into the built Flutter app, then its service worker.")]
[private]
_flutter-bridge:
    cd hosts/web && bunx tsc -b && bunx --bun vite build --config vite.flutter.config.ts
    rsync -a --delete hosts/web/flutter/build/bridge/ hosts/web/flutter/build/web/bridge/
    cd hosts/web && bun flutter-cache.mjs

[doc("Install emsdk 4.0.7, vcpkg and the Playwright browsers where the recipes look for them (the setup steps of the engine workflow).")]
[private]
setup:
    [ -d {{emsdk}} ] || git clone -q https://github.com/emscripten-core/emsdk {{emsdk}}
    {{emsdk}}/emsdk install 4.0.7 && {{emsdk}}/emsdk activate 4.0.7
    [ -d {{vcpkg}} ] || git clone -q https://github.com/microsoft/vcpkg {{vcpkg}}
    [ -x {{vcpkg}}/vcpkg ] || {{vcpkg}}/bootstrap-vcpkg.sh -disableMetrics
    cd core/tests/webgl && bun install --frozen-lockfile && bunx playwright install chromium chromium-headless-shell
    cd hosts/web && bun update @dzackgarza/freetikz && bunx playwright install chromium chromium-headless-shell

[doc("Build the engine for wasm32 (Swift builds only on the macOS CI runner). EMSDK names an activated emsdk 4.0.7, VCPKG_ROOT a vcpkg clone.")]
[private]
engine-wasm:
    @test -x {{emsdk}}/upstream/emscripten/em++ || { echo "No emsdk at {{emsdk}}: run just setup" >&2; exit 1; }
    cmake -S core -B {{build}} -G Ninja -DCMAKE_BUILD_TYPE=Release \
      -DCMAKE_TOOLCHAIN_FILE={{vcpkg}}/scripts/buildsystems/vcpkg.cmake \
      -DVCPKG_CHAINLOAD_TOOLCHAIN_FILE={{emsdk}}/upstream/emscripten/cmake/Modules/Platform/Emscripten.cmake \
      -DVCPKG_TARGET_TRIPLET=wasm32-emscripten -DVCPKG_MANIFEST_FEATURES=tests -DINK_BUILD_TESTS=ON
    cmake --build {{build}}

[private]
engine-test: engine-wasm
    cd {{build}} && ctest --output-on-failure
    qpdf --check {{build}}/tests/a4.pdf
    cd core/tests/webgl && bun install --frozen-lockfile && WEBGL_CHECK_DIR=$PWD/../../build/wasm/tests/webgl bunx playwright test -c playwright.config.mjs --project chromium

[private]
test-commit:
    uvx yamllint -s -d '{extends: relaxed, rules: {line-length: disable}}' project.yml .github/workflows/ios.yml .github/workflows/engine.yml .github/workflows/web.yml

[private]
test-push: test-commit

[doc("Rewrite core/tests/fixtures/ink (traces and host outline goldens) on the Linux host.")]
[private]
ink-fixtures:
    cmake -S core/tools/ink-host -B core/build/ink-host -G Ninja -DCMAKE_BUILD_TYPE=Release \
      -DCMAKE_TOOLCHAIN_FILE={{vcpkg}}/scripts/buildsystems/vcpkg.cmake
    cmake --build core/build/ink-host
    core/build/ink-host/ink_host_fixtures core/build/ink-host/_deps/google_ink-src core/tests/fixtures/ink

[doc("Rewrite core/tests/fixtures/documents: the output of the engine for each notebook in tests/documents.")]
[private]
document-fixtures: engine-wasm
    node {{build}}/tests/write_documents.js tests/documents core/tests/fixtures/documents full custom-size

[doc("Rewrite core/tests/fixtures/templates: the notebook of each built-in template.")]
[private]
template-fixtures: engine-wasm
    node {{build}}/tests/write_templates.js core/tests/fixtures/templates

[doc("Rewrite core/tests/fixtures/render: the Chromium rendering of each listed page in core/tests/fixtures/documents and core/tests/fixtures/templates.")]
[private]
render-goldens:
    cd core/tests/webgl && bun install --frozen-lockfile && bun run render-goldens.mjs

[doc("Zoom and input timings in Chromium on the GPU of this machine (not run in CI, which has no GPU).")]
[private]
frame-times: engine-wasm
    cd core/tests/webgl && bun install --frozen-lockfile && WEBGL_CHECK_DIR=$PWD/../../build/wasm/tests/webgl bunx playwright test frame.spec.mjs -c playwright.config.mjs --project chromium-gpu --reporter list

[doc("The web engine module (core/build/wasm/web/engine.mjs, .wasm, .d.mts) and its Node test build; --emit-tsd runs the tsc that hosts/web installs.")]
[private]
engine-module: engine-wasm
    cd hosts/web && bun update @dzackgarza/freetikz
    PATH="$PWD/hosts/web/node_modules/.bin:$PATH" cmake --build {{build}} --target engine engine_test

[doc("The TypeScript wrapper: type check against the --emit-tsd types of the module, then the Node tests.")]
[private]
web-engine-test: engine-module
    mkdir -p hosts/web/src/engine/wasm
    cp {{build}}/web/engine.* {{build}}/web/engine_test.* hosts/web/src/engine/wasm/
    cd hosts/web && bunx tsc -b && node --test src/engine/engine.test.ts

[doc("Build the web app on this machine and copy it to /var/www/math-notes (served at http://localhost/math-notes/). CI is the usual builder: push, then `just web-fetch`.")]
[private]
web-deploy: web-build
    rsync -a --delete hosts/web/flutter/build/web/ /var/www/math-notes/

[doc("Deploy the CI build of the checked-out commit: the engine module to hosts/web/src/engine/wasm, the web app to /var/www/math-notes. The artifacts exist once the job \"web\" of the Engine (wasm32) run has run (`gh run watch --interval 60 <run>`).")]
[private]
web-fetch:
    #!/usr/bin/env bash
    set -euo pipefail
    sha="$(git rev-parse HEAD)"
    run="$(gh run list --workflow engine.yml --commit "$sha" --limit 10 --json databaseId,status,conclusion --jq '[.[] | select(.status == "completed" and .conclusion == "success")][0].databaseId // empty')"
    if [ -z "$run" ]; then
      echo "No successful Engine (wasm32) run for $sha: push the commit, or run: gh workflow run engine.yml --ref $(git branch --show-current)" >&2
      exit 1
    fi
    dir="hosts/web/flutter/build/ci/$run"
    if [ ! -f "$dir/.ready" ]; then
      if [ -e "$dir" ]; then trash "$dir"; fi
      mkdir -p "$dir"
      gh run download "$run" -n engine-module -D "$dir/engine"
      gh run download "$run" -n web-app -D "$dir/web"
      touch "$dir/.ready"
    fi
    mkdir -p hosts/web/src/engine/wasm
    rsync -a "$dir/engine/" hosts/web/src/engine/wasm/
    rsync -a --delete "$dir/web/" /var/www/math-notes/
    echo "Deployed run $run of $sha to http://localhost/math-notes/"

[doc("Vitest Browser Mode in Chromium, then Playwright against the deployment.")]
[private]
web-test: web-deploy
    cd hosts/web && bunx vitest run
    cd hosts/web && bunx playwright test

write_dir := env_var_or_default("WRITE_DIR", env_var("HOME") / ".cache/math-notes/Write")

[doc("Build the head of the Write fork (dzackgarza/Write, branch replay-harness) and regenerate every case in tests/fixtures/write (see its README.md).")]
[private]
write-fixtures:
    #!/usr/bin/env bash
    set -euo pipefail
    W="{{write_dir}}"
    F="{{justfile_directory()}}/tests/fixtures/write"
    if [ ! -d "$W" ]; then
      git clone --recurse-submodules -b replay-harness https://github.com/dzackgarza/Write "$W"
    fi
    git -C "$W" fetch origin replay-harness
    git -C "$W" checkout -q replay-harness
    git -C "$W" merge --ff-only origin/replay-harness
    git -C "$W" submodule update --init miniz nanovgXC pugixml stb ugui ulib usvg
    env -u EMSDK make -C "$W/syncscribble" USE_SYSTEM_SDL=1 DEBUG=1 SANITIZE=0 -j"$(nproc)" >/dev/null
    cp "$W"/scribbleres/fonts/* "$W/syncscribble/Debug/"
    tmp=$(mktemp -d)
    trap 'trash "$tmp"' EXIT
    run() { env -u WAYLAND_DISPLAY SDL_VIDEODRIVER=x11 xvfb-run -a -s "-screen 0 1280x1024x24" "$W/syncscribble/Debug/Write" "$@"; }
    mkdir "$tmp/rec" "$tmp/replay"
    out=$(cd "$W/syncscribble" && WRITE_RECORD_DIR="$tmp/rec" run --test 2>&1) || true
    trash "$W"/scribbletest/test*_out.html "$W"/scribbletest/test*_{out,ref,diff}.png 2>/dev/null || true
    grep -q "with 0 failed tests" <<<"$out" || { echo "$out" >&2; exit 1; }
    for trace in "$tmp"/rec/test*.trace; do
      n=$(basename "$trace" .trace)
      mkdir -p "$F/upstream-$n"
      cp "$trace" "$F/upstream-$n/trace.txt"
      if [ -f "$W/scribbletest/${n}_in.html" ]; then cp "$W/scribbletest/${n}_in.html" "$F/upstream-$n/input.html"; fi
    done
    (cd "$W/syncscribble" && WRITE_REPLAY_DIR="$F" WRITE_REPLAY_TMP="$tmp/replay" run --replaytest)

[doc("Each pencil stroke in an iPad log (idevicesyslog capture or CI app-test log), with every stroke that did not commit.")]
[private]
stroke-timeline capture:
    uv run --script scripts/stroke-timeline.py {{capture}}
