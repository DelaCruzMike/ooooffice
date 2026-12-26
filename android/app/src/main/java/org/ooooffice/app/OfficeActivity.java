package org.ooooffice.app;

import androidx.browser.customtabs.CustomTabsCallback;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/** Opens ooooffice.org full screen in the phone's own browser engine (a Trusted Web Activity). */
public class OfficeActivity extends LauncherActivity {
    /**
     * The library's own callback closes the app with a crash when a page cannot be loaded, for example without internet.
     * The office needs a connection anyway, so people get the browser's "you are offline" page instead.
     */
    @Override
    protected CustomTabsCallback getCustomTabsCallback() {
        return new CustomTabsCallback();
    }
}
