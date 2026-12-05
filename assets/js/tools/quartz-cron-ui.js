(function (root) {
  'use strict';
  function init() {
    var form = document.getElementById('qcForm'); if (!form) return;
    var h = root.KJTools.h, A = root.KJA, out = document.getElementById('qcOut');
    form.addEventListener('submit', function (event) {
      event.preventDefault(); out.hidden = false; out.textContent = '';
      try {
        var e = form.elements, result = root.KJQuartzCron.schedule({ frequency: e.frequency.value, hour: e.hour.value, minute: e.minute.value, weekday: e.weekday.value, day: e.day.value, zone: e.zone.value.trim() });
        out.appendChild(A.codeBlock('Quartz expression', result.expression, 'quartz-cron.txt', 'Seconds, minutes, hours, day-of-month, month, day-of-week. ? means no specific value.'));
        out.appendChild(A.codeBlock('Sling scheduler property', JSON.stringify({ 'scheduler.expression': result.expression }, null, 2), 'scheduler-properties.json', 'Example property only; add it to your component configuration. Configure timezone separately using your scheduler implementation.'));
        var snippet = [
          'import org.osgi.service.component.annotations.Component;',
          'import org.osgi.service.metatype.annotations.Designate;',
          'import org.osgi.service.metatype.annotations.ObjectClassDefinition;',
          '',
          '@Component(service = Runnable.class, property = {',
          '  "scheduler.expression=' + result.expression + '",',
          '  "scheduler.concurrent:Boolean=false"',
          '})',
          '@Designate(ocd = ExampleScheduledTask.Config.class)',
          'public class ExampleScheduledTask implements Runnable {',
          '  @ObjectClassDefinition(name = "Example scheduled task")',
          '  public @interface Config {',
          '    String scheduler_expression() default "' + result.expression + '";',
          '    boolean scheduler_concurrent() default false;',
          '  }',
          '  @Override public void run() {',
          '    // Implement resumable, idempotent work here.',
          '  }',
          '}'
        ].join('\n');
        out.appendChild(A.codeBlock('Illustrative OSGi component', snippet, 'ExampleScheduledTask.java', 'Adapt and test against your Sling and OSGi versions. Disabling concurrent executions does not coordinate across instances.'));
        out.appendChild(h('h3', { text: 'Next matching local times in ' + e.zone.value.trim() }));
        out.appendChild(h('ol', null, result.times.map(function (t) { return h('li', { text: t.local + ' (' + t.iso + ')' }); })));
        out.appendChild(h('p', { class: 'muted kt-hint', text: 'Wall-clock preview, not a guarantee of trigger execution. Verify daylight-saving overlaps, misfires and timezone configuration in your Quartz version.' }));
      } catch (error) { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: error.message })); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
